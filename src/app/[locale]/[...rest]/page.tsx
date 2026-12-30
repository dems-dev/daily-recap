import { notFound } from "next/navigation";

/** Catches every address no other route matches, so it gets the localized 404 page. */
export default function UnknownPage() {
  notFound();
}
