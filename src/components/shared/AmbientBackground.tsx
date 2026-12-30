/**
 * Decorative ambient emerald-mint radial gradient orbs calibrated to logo.png (#009080 / #30D080 / #50E080).
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
    >
      {/* Top-left luminous leaf-mint glow */}
      <div
        className="absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full opacity-55 blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(80, 224, 128, 0.34) 0%, rgba(0, 160, 128, 0.16) 52%, rgba(238, 248, 246, 0) 76%)',
        }}
      />
      {/* Top-right bright white-jade specular halo */}
      <div
        className="absolute top-10 -right-28 w-[480px] h-[480px] rounded-full opacity-60 blur-[100px]"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 255, 255, 0.92) 0%, rgba(48, 208, 128, 0.28) 46%, rgba(238, 248, 246, 0) 76%)',
        }}
      />
      {/* Bottom-center deep logo teal horizon glow */}
      <div
        className="absolute -bottom-36 left-1/3 w-[620px] h-[460px] rounded-full opacity-45 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(0, 144, 128, 0.24) 0%, rgba(48, 208, 128, 0.22) 48%, rgba(238, 248, 246, 0) 78%)',
        }}
      />
    </div>
  );
}
