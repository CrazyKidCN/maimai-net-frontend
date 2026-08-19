export function PlayRing({
  className = "",
  size = 340,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <div
      className={`relative aspect-square ${className}`}
      style={{ width: size, maxWidth: "100%" }}
      aria-hidden="true"
    >
      <img
        src="/dila-bear.png"
        alt=""
        className="ring-spin size-full object-contain outline-none"
      />
    </div>
  );
}
