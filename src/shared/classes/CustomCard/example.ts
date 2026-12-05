import type { CustomCardManifest } from "./CustomCardManifest";

export const exampleManifest: CustomCardManifest = {
  id: "custom-true-false",
  version: "1",
  label: "Custom true / false",
  description: "A React card rendered inside the iframe sandbox.",
  entry: "card.jsx",
  minHeight: 220,
};

/** Same component convention as the supplied prototype, with card lifecycle methods. */
export const exampleSource = `
const cardModule = {
  createEmpty() { return {question: "The sun is a star.", answer: true}; },
  emptyResponse() { return null; },
  isComplete(response) { return typeof response === "boolean"; },
  grade(data, response) { const correct = response === data.answer; return {correct, score: correct ? 1 : 0}; },
  validate(data) { return typeof data.question === "string" && data.question.trim() ? [] : [{field: "question", message: "Write a question."}]; }
};

function Card({state, actions, setCss, onOutput}) {
  const [clicks, setClicks] = React.useState(0);
  React.useEffect(() => {
    setCss("body{color:#0f172a;background:white} .card{display:grid;gap:14px} button,input{padding:8px;border:1px solid #94a3b8;border-radius:6px} button[aria-pressed=true]{background:#dbeafe}");
  }, [setCss]);
  const data = state.data;
  if (state.view === "edit") return <div className="card">
    <label>Question <input aria-label="Question" value={data.question} onChange={event => actions.setData({...data, question:event.target.value})} /></label>
    <label>Correct answer <select aria-label="Correct answer" value={String(data.answer)} onChange={event => actions.setData({...data, answer:event.target.value === "true"})}><option value="true">True</option><option value="false">False</option></select></label>
  </div>;
  if (state.view === "studyFront") return <p>{data.question}</p>;
  if (state.view === "studyBack") return <p>{data.answer ? "True" : "False"}</p>;
  if (state.view === "quizBack") return <div className="card"><p>{state.result.correct ? "Correct" : "Incorrect"}</p><p>Correct answer: {String(data.answer)}</p><p>Your answer: {String(state.response)}</p></div>;
  return <div className="card"><p>{data.question}</p><div>{[true,false].map(value => <button key={String(value)} aria-pressed={state.response === value} onClick={() => {setClicks(clicks + 1);actions.setResponse(value);onOutput({clicks:clicks + 1});}}>{String(value)}</button>)}</div><p>Local React state: {clicks} clicks</p><button onClick={() => actions.requestSubmit()}>Submit answer</button></div>;
}
`;
