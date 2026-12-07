import type { StoryCard } from "@/lib/types";
import { actionSendFollowup, actionStoryToBoard } from "../../../actions";
import CopyButton from "../../../copy-button";

/** What Claude made of one answer. Lives under the answer in HQ; nothing here reaches the client. */
export default function StoryBlock({ story, slug }: { story: StoryCard; slug: string }) {
  if (story.status === "running") return <p className="state" style={{ marginTop: 8 }}>Writing the story card</p>;
  if (story.status === "failed") return <p className="state" style={{ marginTop: 8, color: "var(--red)" }}>Story card failed: {story.error}</p>;
  const s = story.story; const f = story.followup; const h = story.hooks;
  const forEditor = h ? [`Hooks`, ...h.hooks.map((x, i) => `${i + 1}. ${x}`), ``, `Script (30s, his voice)`, h.script, ``, `Caption`, h.caption, ``, `Film: ${s.film}`, s.private ? `PRIVATE, do not use: ${s.private}` : ""].join("\n") : "";
  return (
    <div style={{ marginTop: 12, borderLeft: "2px solid var(--ink)", paddingLeft: 14, display: "grid", gap: 10 }}>
      <div>
        <span className="label" style={{ color: "var(--dim)" }}>The story</span>
        <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{s.lines.map((l, i) => <li key={i} style={{ color: "var(--ink)" }}>{l}</li>)}</ul>
      </div>
      {s.hook ? <div><span className="label" style={{ color: "var(--dim)" }}>Hook, his words</span><div style={{ fontFamily: "var(--fa)", fontStyle: "italic", fontSize: 19, color: "var(--ink)", marginTop: 2 }}>“{s.hook}”</div></div> : null}
      {s.film ? <div><span className="label" style={{ color: "var(--dim)" }}>Film</span><div style={{ marginTop: 2 }}>{s.film}</div></div> : null}
      {s.private ? <div style={{ border: "1px solid var(--red)", padding: "8px 10px" }}><span className="label" style={{ color: "var(--red)" }}>Private, never use</span><div style={{ marginTop: 2 }}>{s.private}</div></div> : null}
      {f ? (
        <div style={{ background: "var(--grey)", padding: "10px 12px", display: "grid", gap: 6 }}>
          <span className="label" style={{ color: "var(--dim)" }}>{f.sent ? "Follow-up sent to his page" : "One follow-up would help"}</span>
          <div style={{ color: "var(--ink)" }}>{f.question}</div>
          {f.why ? <span className="label" style={{ color: "var(--dim)" }}>{f.why}</span> : null}
          {!f.sent ? <form action={actionSendFollowup.bind(null, story.id, slug)}><button className="btn small" type="submit">Send it to him</button></form> : null}
        </div>
      ) : null}
      {h ? (
        <details>
          <summary className="label" style={{ cursor: "pointer", color: "var(--ink)" }}>Hooks, script and caption</summary>
          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
            <ol style={{ margin: 0, paddingLeft: 18 }}>{h.hooks.map((x, i) => <li key={i} style={{ color: "var(--ink)" }}>{x}</li>)}</ol>
            <div><span className="label" style={{ color: "var(--dim)" }}>Script, 30 seconds</span><p style={{ whiteSpace: "pre-wrap", marginTop: 2 }}>{h.script}</p></div>
            <div><span className="label" style={{ color: "var(--dim)" }}>Caption</span><p style={{ marginTop: 2 }}>{h.caption}</p></div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <CopyButton text={forEditor} label="Copy for the editor" waNumber={null} />
              <form action={actionStoryToBoard.bind(null, story.id, slug)}><button className="btn small ghost" type="submit">Put it on the board</button></form>
            </div>
          </div>
        </details>
      ) : null}
      <span className="label" style={{ color: "var(--dim)" }}>Written by {story.model || "the model"} from his answer. Read it before you trust it.</span>
    </div>
  );
}
