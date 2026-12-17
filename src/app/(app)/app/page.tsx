import { redirect } from "next/navigation";

/** The app opens on templates: the fastest way to a first result. */
export default function AppHome() {
  redirect("/app/templates");
}
