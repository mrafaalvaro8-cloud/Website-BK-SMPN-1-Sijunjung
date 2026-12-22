'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';
import type { NavLink } from '@/lib/nav';

export default function AppHeader({
  roleLabel,
  displayName,
  links,
}: {
  roleLabel: string;
  displayName: string;
  links: NavLink[];
}) {
  const pathname = usePathname();
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    activeLinkRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 py-3">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 shrink-0 bg-blue-600 rounded-xl flex items-center justify-center shadow-md" aria-hidden="true">
              <span className="text-white font-bold text-sm">BK</span>
            </div>
            <div className="min-w-0">
              <span className="block font-bold text-slate-900 text-base sm:text-lg leading-tight truncate">SMPN 1 Sijunjung</span>
              <p className="text-xs text-slate-500 font-medium truncate">{roleLabel}</p>
            </div>
          </Link>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-block max-w-[200px] truncate text-sm text-slate-600 font-medium bg-slate-100 px-3 py-1.5 rounded-full">
              {displayName}
            </span>
            <LogoutButton />
          </div>
        </div>
        {links.length > 0 && (
          <nav
            aria-label="Navigasi utama"
            className="flex gap-1 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2 sm:mx-0 sm:px-0"
          >
            {links.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  ref={active ? activeLinkRef : undefined}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center min-h-11 sm:min-h-10 px-3 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-blue-600 active:bg-blue-100'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}
