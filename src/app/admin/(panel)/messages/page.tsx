import { deleteMessage, deleteSubscriber, finishMessage } from "@/app/admin/actions";
import { ActButton, CopyButton } from "@/components/admin/form";
import { Nothing, Panel, Title, when } from "@/components/admin/parts";
import { readMessages, readSubscribers } from "@/db/admin";
import { adminPage } from "@/lib/admin";
import { MARKETS } from "@/lib/markets";

export const metadata = { title: "Messages" };

export default async function Messages() {
  const db = await adminPage(), letters = await readMessages(db), list = await readSubscribers(db);
  return (
    <>
      <Title>Messages</Title>
      <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid gap-3">{letters.length ? letters.map((m) => (
          <Panel key={m.id} className={m.doneAt ? "opacity-70" : "ring-2 ring-gold"}>
            <div className="flex flex-wrap justify-between gap-2"><strong>{m.name}</strong><span className="text-sm text-moss">{MARKETS[m.market].name}, {when(m.createdAt)}</span></div><p className="mt-2 whitespace-pre-wrap break-words">{m.body}</p>
            <div className="mt-4 flex flex-wrap items-start gap-2"><a className="btn min-h-10! px-4! text-sm!" href={`mailto:${m.email}?subject=${encodeURIComponent("Your message to Veyra")}`}>Reply by email</a><ActButton small action={finishMessage} fields={{ id: m.id, done: m.doneAt ? 0 : 1 }} button={m.doneAt ? "Not done yet" : "Mark as done"} /><ActButton small danger action={deleteMessage} fields={{ id: m.id }} button="Delete" sure="This deletes the message for good." yes="Yes, delete it" /></div>
          </Panel>)) : <Panel><Nothing>No messages yet. They come from the contact form on the FAQ page.</Nothing></Panel>}</div>
        <Panel title={`Email list (${list.length})`} side={list.length > 0 && <CopyButton text={list.map((s) => s.email).join(", ")} button="Copy all" />}>
          {list.length ? <ul className="grid gap-3">{list.map((s) => <li key={s.id} className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="block break-all">{s.email}</span><span className="text-sm text-moss">{MARKETS[s.market].name}, {when(s.createdAt)}</span></span><ActButton small danger action={deleteSubscriber} fields={{ id: s.id }} button="Remove" /></li>)}</ul> : <Nothing>Nobody has joined yet.</Nothing>}
        </Panel>
      </div>
    </>
  );
}
