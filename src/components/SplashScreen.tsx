import React, { useEffect, useState } from 'react';
import type { AppMakerConfig } from '../types';
import { BrandMark, MakerSignature } from '../brand';

interface SplashScreenProps {
  onDismiss: () => void;
  makerConfig: AppMakerConfig;
  isRepeatVisit?: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onDismiss,
  makerConfig,
  isRepeatVisit = false,
}) => {
  const [exiting, setExiting] = useState(false);

  const handleExit = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onDismiss();
    }, 260);
  };

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const autoEnterDelay = prefersReduced ? 450 : isRepeatVisit ? 1050 : 2600;
    const enterTimer = window.setTimeout(() => {
      handleExit();
    }, autoEnterDelay);

    return () => {
      window.clearTimeout(enterTimer);
    };
  }, [isRepeatVisit]);

  const makerTitle = makerConfig.makerTitle || 'بقلم إسلام رمضان';

  return (
    <div
      onClick={handleExit}
      className={`fixed inset-0 z-50 bg-[var(--canvas)] text-[var(--ink)] flex flex-col items-center justify-between px-6 py-8 pt-safe pb-safe overflow-hidden transition-opacity duration-300 cursor-pointer ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="region"
      aria-label="افتتاحية تطبيق القارئ فريد حسين"
    >
      <div className="w-full max-w-md flex items-center justify-between gap-3">
        <span className="font-quran text-sm text-[var(--ink-2)]">
          بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleExit();
          }}
          className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--line)] bg-[var(--surface)] text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)] transition-colors cursor-pointer"
        >
          تخطي
        </button>
      </div>

      <div className="flex flex-col items-center text-center my-auto max-w-sm w-full space-y-5">
        <BrandMark size="lg" className="shadow-[var(--shadow-lg)] rounded-lg" />

        <div className="space-y-1.5">
          <h1 className="font-amiri text-3xl font-bold text-[var(--ink)]">
            القارئ فريد حسين
          </h1>
          <p className="text-sm text-[var(--ink-2)] font-medium">
            تلاوات خاشعة برواية حفص عن عاصم
          </p>
        </div>
      </div>

      <footer className="flex flex-col items-center gap-1.5 text-center">
        <MakerSignature size="lg" animate label={makerTitle} />
        <p className="text-xs text-[var(--ink-2)]">
          {makerConfig.copyrightText}
        </p>
      </footer>
    </div>
  );
};
