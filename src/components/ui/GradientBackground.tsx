import { ReactiveAsciiBackground } from "./ReactiveAsciiBackground";

export function GradientBackground() {
  return (
    <div className="backdrop-stage" aria-hidden="true">
      <div className="backdrop-photo" />
      <div className="backdrop-scrim" />
      <ReactiveAsciiBackground />
    </div>
  );
}
