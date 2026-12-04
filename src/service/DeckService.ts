import {
  DeckInstance,
  DECK_FILE_FORMATS,
  formatForFile,
  type ImportResult,
  jsonDeckFormat,
} from "@/shared/classes";
import {
  CloudDeckRepository,
  type DeckRepository,
  LocalStorageDeckRepository,
} from "@/storage";
import { StorageLocation } from "@/shared/types/StorageLocation";
import type { User } from "@/shared/types/User";
import type { UUID } from "@/shared/types/UUID";
import { AuthService } from "./auth/AuthService";
import { Observable } from "./Observable";
import { CustomCardService } from "./CustomCardService";
import type { DeckDto } from "@/shared/classes/Deck/DeckInstance";

/** What a DeckService is built from. Swappable in tests via {@link DeckService.resetForTests}. */
export interface DeckServiceDependencies {
  auth: AuthService;
  local: DeckRepository;
  cloud: (user: User) => DeckRepository;
  customCards: {
    ready(): Promise<void>;
    prepareDeck(deck: DeckInstance): Promise<DeckInstance>;
    installDeckPackages(
      deck: Pick<DeckDto, "id" | "customCards">,
    ): Promise<void>;
    subscribe?(listener: () => void): () => void;
  };
}

const defaultDependencies = (
  customCards: DeckServiceDependencies["customCards"] = CustomCardService.getInstance(),
): DeckServiceDependencies => {
  return {
    auth: AuthService.getInstance(),
    local: new LocalStorageDeckRepository((dto) =>
      dto.customCards === undefined
        ? Promise.resolve()
        : customCards.installDeckPackages(dto),
    ),
    cloud: (user) => new CloudDeckRepository(user),
    customCards,
  };
};

export class DeckService extends Observable {
  private static instance: DeckService | null = null;

  private readonly repositories = new Map<StorageLocation, DeckRepository>();
  private readonly createCloud: (user: User) => DeckRepository;
  private readonly auth: AuthService;
  private readonly unsubscribeAuth: () => void;
  private readonly unsubscribeCustomCards: () => void;
  private locations: readonly StorageLocation[] = [];
  private version = 0;
  private readonly customCards: DeckServiceDependencies["customCards"];

  private constructor({
    auth,
    local,
    cloud,
    customCards,
  }: DeckServiceDependencies) {
    super();
    this.auth = auth;
    this.customCards = customCards;
    this.createCloud = cloud;
    this.repositories.set(StorageLocation.Local, local);
    this.syncUser();
    this.unsubscribeAuth = auth.subscribe(() => this.syncUser());
    this.unsubscribeCustomCards =
      customCards.subscribe?.(() => this.changed()) ?? (() => {});
  }

  static getInstance(): DeckService {
    // TODO: on the server this instance is shared by every request. That's fine
    DeckService.instance ??= new DeckService(defaultDependencies());
    return DeckService.instance;
  }

  /** Test seam: replaces the instance with one built from the given (fake) dependencies. */
  static resetForTests(
    overrides: Partial<DeckServiceDependencies> = {},
  ): DeckService {
    DeckService.instance?.unsubscribeAuth();
    DeckService.instance?.unsubscribeCustomCards();
    const customCards = overrides.customCards ?? {
      ready: async () => {},
      prepareDeck: async (deck: DeckInstance) => deck,
      installDeckPackages: async () => {},
    };
    DeckService.instance = new DeckService({
      ...defaultDependencies(customCards),
      ...overrides,
    });
    return DeckService.instance;
  }

  getLocations = (): readonly StorageLocation[] => this.locations;

  getVersion = (): number => this.version;

  async list(): Promise<DeckInstance[]> {
    await this.customCards.ready();
    const decks = await Promise.all(
      [...this.repositories.values()].map((repo) => repo.list()),
    );
    return decks.flat().sort((a, b) => b.updated_at - a.updated_at);
  }

  async get(id: UUID): Promise<DeckInstance | null> {
    await this.customCards.ready();
    for (const repo of this.repositories.values()) {
      const deck = await repo.get(id);
      if (deck) return deck;
    }
    return null;
  }

  async save(deck: DeckInstance, previous?: StorageLocation): Promise<void> {
    const repository = this.repository(deck.storage);
    const prepared = await this.customCards.prepareDeck(deck);
    await repository.save(prepared);
    if (previous && previous !== deck.storage) {
      await this.repository(previous).delete(deck.id);
    }
    this.changed();
  }

  async export(deck: DeckInstance): Promise<void> {
    const prepared = await this.customCards.prepareDeck(deck);
    jsonDeckFormat.export(prepared.toDto());
  }

  async delete(deck: DeckInstance): Promise<void> {
    await this.repository(deck.storage).delete(deck.id);
    this.changed();
  }

  async importDecks(
    file: File,
    storage: StorageLocation,
  ): Promise<ImportResult> {
    await this.customCards.ready();
    const format = formatForFile(file);
    if (!format) {
      const supported = DECK_FILE_FORMATS.map((f) => f.label).join(", ");
      return {
        decks: [],
        errors: [`"${file.name}" isn't a supported file (${supported}).`],
      };
    }

    const result = await format.import(file, {
      storage,
      belongs_to: this.auth.getUser()?.id ?? null,
    });
    const repo = this.repository(storage);
    const imported: ImportResult = { decks: [], errors: [...result.errors] };
    for (const dto of result.decks) {
      try {
        await this.customCards.installDeckPackages(dto);
        const prepared = await this.customCards.prepareDeck(
          DeckInstance.fromDto(dto),
        );
        await repo.save(prepared);
        imported.decks.push(prepared.toDto());
      } catch (error) {
        imported.errors.push(
          `Could not save "${dto.name}": ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    if (imported.decks.length > 0) this.changed();
    return imported;
  }

  /** Adds the cloud repository on login and drops it on logout. */
  private syncUser(): void {
    const user = this.auth.getUser();
    if (user) {
      this.repositories.set(StorageLocation.Cloud, this.createCloud(user));
    } else {
      this.repositories.delete(StorageLocation.Cloud);
    }
    this.locations = [...this.repositories.keys()];
    this.changed();
  }

  private changed(): void {
    this.version++;
    this.notify();
  }

  private repository(location: StorageLocation): DeckRepository {
    const repo = this.repositories.get(location);
    if (!repo) throw new Error(`No access to "${location}" storage.`);
    return repo;
  }
}
