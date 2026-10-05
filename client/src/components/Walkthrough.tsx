import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useT } from "../i18n";
import { Mascot } from "../mascot";
import { useProfile } from "../profile";
import {
  WALKTHROUGH_OPEN_EVENT,
  isWalkthroughDone,
  markWalkthroughDone,
} from "../walkthrough";

const STEPS = [
  { titleKey: "walkthrough.s1.title", bodyKey: "walkthrough.s1.body" },
  { titleKey: "walkthrough.s2.title", bodyKey: "walkthrough.s2.body" },
  { titleKey: "walkthrough.s3.title", bodyKey: "walkthrough.s3.body" },
  { titleKey: "walkthrough.s4.title", bodyKey: "walkthrough.s4.body" },
  { titleKey: "walkthrough.s5.title", bodyKey: "walkthrough.s5.body" },
] as const;

export default function Walkthrough() {
  const { user } = useAuth();
  const { current, ready } = useProfile();
  const { t } = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const offeredRef = useRef(false);

  const openTour = useCallback(() => {
    setStep(0);
    setOpen(true);
  }, []);

  const close = useCallback(
    (done: boolean) => {
      // Mark done only so auto-open won't fire again; manual open always works.
      if (user && done) markWalkthroughDone(user.id);
      setOpen(false);
      setStep(0);
    },
    [user],
  );

  useEffect(() => {
    if (!user || !ready || !current || offeredRef.current) return;
    if (isWalkthroughDone(user.id)) return;
    offeredRef.current = true;
    const timer = window.setTimeout(openTour, 800);
    return () => window.clearTimeout(timer);
  }, [user?.id, ready, current?.id, openTour]);

  useEffect(() => {
    function onReplay() {
      openTour();
    }
    window.addEventListener(WALKTHROUGH_OPEN_EVENT, onReplay);
    return () => window.removeEventListener(WALKTHROUGH_OPEN_EVENT, onReplay);
  }, [openTour]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !user) return null;

  const total = STEPS.length;
  const currentStep = STEPS[step];
  const last = step === total - 1;

  return createPortal(
    <div className="walkthrough" role="presentation">
      <button
        type="button"
        className="walkthrough__backdrop"
        aria-label={t("walkthrough.skip")}
        onClick={() => close(true)}
      />
      <div
        className="walkthrough__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="walkthrough__head">
          <p className="walkthrough__progress muted small">
            {t("walkthrough.progress", { n: step + 1, total })}
          </p>
          <button type="button" className="walkthrough__skip text-link" onClick={() => close(true)}>
            {t("walkthrough.skip")}
          </button>
        </div>
        <div className="walkthrough__mascot">
          <Mascot mood={last ? "cheer" : "idle"} size={80} />
        </div>
        <h2 id="walkthrough-title" className="walkthrough__title">{t(currentStep.titleKey)}</h2>
        <p className="walkthrough__body">{t(currentStep.bodyKey)}</p>
        <div className="walkthrough__dots" aria-hidden="true">
          {STEPS.map((_, index) => (
            <span key={index} className={index === step ? "is-on" : undefined} />
          ))}
        </div>
        <div className="walkthrough__actions">
          {step > 0 ? (
            <button type="button" className="button" onClick={() => setStep((s) => s - 1)}>
              {t("walkthrough.back")}
            </button>
          ) : (
            <span className="walkthrough__actions-spacer" aria-hidden="true" />
          )}
          {last ? (
            <button
              type="button"
              className="button primary"
              onClick={() => {
                close(true);
                navigate("/practice?mode=gap");
              }}
            >
              {t("walkthrough.finish")}
            </button>
          ) : (
            <button type="button" className="button primary" onClick={() => setStep((s) => s + 1)}>
              {t("walkthrough.next")}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
