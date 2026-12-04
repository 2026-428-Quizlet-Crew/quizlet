import type { CustomCardArchive } from "@/shared/types/CustomCardArchive";

export interface CustomCardRepository {
  list(): Promise<CustomCardArchive[]>;
  save(archive: CustomCardArchive): Promise<void>;
}
