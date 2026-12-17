import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { useRouter } from "@/shims/next-navigation";

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean;
};

function isExternal(href: string): boolean {
  return /^(https?:|mailto:|tel:|\/\/)/i.test(href);
}

const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, replace = false, scroll = true, prefetch: _prefetch, onClick, target, ...rest },
  ref,
) {
  const router = useRouter();
  const external = isExternal(href);
  const isAnchor = href.startsWith("#") && !href.startsWith("#/");
  const isInternal = !external && !isAnchor && href.startsWith("/");
  const renderedHref = isInternal ? `#${href}` : href;

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (target && target !== "_self") return;
    if (external) return;

    if (isAnchor) {
      e.preventDefault();
      const id = decodeURIComponent(href.slice(1));
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (isInternal) {
      e.preventDefault();
      if (replace) router.replace(href, { scroll });
      else router.push(href, { scroll });
    }
  };

  return <a ref={ref} href={renderedHref} target={target} onClick={handleClick} {...rest} />;
});

export default Link;
