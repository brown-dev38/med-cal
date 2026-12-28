import Image from "next/image";

/** The faculty's emblem. `className` sets its size; the text beside it says the name. */
export const Logo = ({ className = "h-11 w-11" }: { className?: string }) => (
  <Image
    src="/medicine-logo.png"
    alt=""
    width={96}
    height={96}
    loading="eager"
    className={`shrink-0 object-contain ${className}`}
  />
);
