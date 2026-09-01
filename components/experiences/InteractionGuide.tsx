import Image from "next/image";
import type { ExperienceId } from "@/lib/installation-state";

type GuideStep = {
  cue: string;
  action: string;
  detail: string;
  images: string[];
  imageMode?: "pair" | "alternatives";
};

type Guide = { title: string; steps: GuideStep[] };

const GUIDES: Partial<Record<ExperienceId, Guide>> = {
  slides: { title: "CHANGE THE SLIDE", steps: [
    { cue: "TWO FINGERS", action: "Hold in the left or right third", detail: "Use either hand in one of the screen's outer thirds.", images: ["/tutorial-hands/two-finger.png"] },
    { cue: "THEN MOVE INWARD", action: "Pull or slide toward the centre", detail: "Move from the outer third past halfway to change the slide.", images: ["/tutorial-hands/two-finger.png"] },
  ] },
  physics: { title: "MOVE THE OBJECTS", steps: [
    { cue: "OPEN PALM", action: "Move over an object", detail: "Open your hand and wait until the object lights up.", images: ["/tutorial-hands/open.png"] },
    { cue: "PINCH OR FIST", action: "Grab and move it", detail: "Keep holding while you move the object.", images: ["/tutorial-hands/pinch-open.png", "/tutorial-hands/fist-transparent.png"], imageMode: "alternatives" },
    { cue: "BOTH HANDS", action: "Resize or rotate together", detail: "Grab the same object with both hands, then spread or turn.", images: ["/tutorial-hands/pinch-open.png", "/tutorial-hands/pinch-open.png"], imageMode: "pair" },
  ] },
  globe: { title: "EXPLORE THE MAP", steps: [
    { cue: "ONE HAND · PINCH OR FIST", action: "Drag to move the map", detail: "Keep holding while you move your hand across the screen.", images: ["/tutorial-hands/pinch-open.png", "/tutorial-hands/fist-transparent.png"], imageMode: "alternatives" },
    { cue: "TWO HANDS · HOLD BOTH", action: "Spread to zoom · turn to rotate", detail: "Grab with both hands, then move them apart or twist.", images: ["/tutorial-hands/pinch-open.png", "/tutorial-hands/pinch-open.png"], imageMode: "pair" },
  ] },
  cipher: { title: "FIND AND FILE THE CODE", steps: [
    { cue: "OPEN PALM", action: "Sweep across to reveal a group", detail: "Move over the number field and stop when hidden numbers grow.", images: ["/tutorial-hands/open.png"] },
    { cue: "PINCH OR FIST", action: "Lift and carry the group", detail: "Keep holding the revealed numbers while you move.", images: ["/tutorial-hands/pinch-open.png", "/tutorial-hands/fist-transparent.png"], imageMode: "alternatives" },
    { cue: "KEEP HOLDING", action: "Deliver it inside any numbered bay", detail: "Move the whole group across the bay before you release.", images: ["/tutorial-hands/fist-transparent.png"] },
  ] },
  aperture: { title: "SHAPE THE FIELD", steps: [
    { cue: "FIRST HAND · OPEN", action: "Choose a property", detail: "Hold over a row until that property is selected.", images: ["/tutorial-hands/open.png"] },
    { cue: "SECOND HAND · THUMB + INDEX", action: "Shape the selected value", detail: "Move thumb and index together or apart to change it.", images: ["/tutorial-hands/pinch-open.png"] },
  ] },
  deflector: { title: "REPEL THE DEMANDS", steps: [
    { cue: "OBJECTS ENTER FROM EVERY EDGE", action: "Move into an incoming object's path", detail: "Watch the flat screen plane and meet the object before it reaches the centre.", images: ["/tutorial-hands/open.png"] },
    { cue: "OPEN · CLOSED · ANY SHAPE", action: "Swipe through it to bat it away", detail: "No gesture is required — the direction of your hand sends the work flying.", images: ["/tutorial-hands/open.png", "/tutorial-hands/fist-transparent.png"], imageMode: "alternatives" },
  ] },
  pong: { title: "MOVE YOUR PADDLE", steps: [
    { cue: "ANY HAND · LEFT OR RIGHT TEAM", action: "Top moves up · bottom moves down", detail: "The vote ratio sets the paddle position. An even vote means centre.", images: ["/tutorial-hands/open.png", "/tutorial-hands/fist-transparent.png"], imageMode: "alternatives" },
  ] },
};

export function InteractionGuide({ experience }: { experience: ExperienceId }) {
  const guide = GUIDES[experience];
  if (!guide) return null;
  return (
    <aside className="interaction-guide" aria-label="How to interact">
      <div className="interaction-guide__title"><span>HOW TO</span><strong>{guide.title}</strong></div>
      <div className="interaction-guide__steps">
        {guide.steps.map((step, index) => (
          <div className="interaction-guide__step" key={`${experience}-${step.cue}-${step.action}`}>
            <span className="interaction-guide__number">{String(index + 1).padStart(2, "0")}</span>
            <div className="interaction-guide__copy"><strong>{step.action}</strong><span>{step.detail}</span><em>{step.cue}</em></div>
            <div className={`interaction-guide__hands ${step.imageMode ? `is-${step.imageMode}` : ""}`}>
              {step.images.map((src, imageIndex) => <Image src={src} width={1254} height={1254} alt="" unoptimized={src.endsWith("fist-transparent.png")} key={`${src}-${imageIndex}`} />)}
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
