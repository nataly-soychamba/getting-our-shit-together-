import { Nav } from "@/components/nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="mx-auto max-w-xl px-4 pt-5 pb-28">{children}</main>
      <Nav />
    </>
  );
}
