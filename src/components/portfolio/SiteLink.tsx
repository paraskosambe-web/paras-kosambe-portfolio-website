import { Link } from "@tanstack/react-router";
import type { MouseEventHandler, ReactNode } from "react";

interface SiteLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  onMouseMove?: MouseEventHandler<HTMLAnchorElement>;
  target?: string;
  rel?: string;
  download?: boolean | string;
}

function isClientRoute(href: string) {
  const path = href.split(/[?#]/, 1)[0] ?? href;
  return href.startsWith("/")
    && !href.startsWith("//")
    && !href.startsWith("/api/")
    && !href.startsWith("/media/")
    && !href.includes("#")
    && !/\.[^/]+$/.test(path);
}

export function SiteLink({ href, download, ...props }: SiteLinkProps) {
  if (download === undefined && isClientRoute(href)) {
    const routeProps = {
      ...props,
      ...(props.target === undefined ? {} : { target: props.target }),
      ...(props.rel === undefined ? {} : { rel: props.rel }),
    };
    return <Link to={href as never} {...routeProps} />;
  }

  return <a href={href} download={download} {...props} />;
}
