import { redirect } from "next/navigation";

/** The AI editor starts on its prompt screen, which also lists the user's projects. */
export default function EditorHome() {
  redirect("/app/editor/new");
}
