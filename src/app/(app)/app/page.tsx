import { redirect } from "next/navigation";

/** The editor's project list lands here later; until then the app opens on the AI tools. */
export default function AppHome() {
  redirect("/app/tools");
}
