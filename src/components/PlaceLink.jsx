/** A restaurant name that opens Google Maps directions in a new tab. */
export default function PlaceLink({ href, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Directions in Google Maps (opens in a new tab)"
      className="hover:text-orange-600 hover:underline focus-visible:outline-2 focus-visible:outline-orange-600 dark:hover:text-orange-400"
    >
      {children}
    </a>
  );
}
