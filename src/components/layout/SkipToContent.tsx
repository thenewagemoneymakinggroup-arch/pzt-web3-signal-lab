export function SkipToContent() {
  const jumpToHeading = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const main = document.getElementById("main");
    if (!main) return;
    const target = main.querySelector<HTMLElement>("h1") ?? main;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: "auto" });
  };

  return (
    <div className="flex w-full justify-center border-b border-gold/20 bg-surface/60 px-4 py-1.5">
      <a
        href="#main"
        onClick={jumpToHeading}
        className="inline-flex min-h-8 items-center rounded-full border border-gold/40 px-3 text-xs font-medium tracking-wide text-foreground transition-colors hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Skip to content
      </a>
    </div>
  );
}
