"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  Settings as SettingsIcon,
  User as UserIcon,
  GitBranch,
  Calendar,
  ExternalLink,
} from "lucide-react";
import { ConsoleShell } from "@/components/ConsoleShell";
import { useAuth } from "@/components/AuthProvider";
import { RepoForm } from "@/components/RepoForm";
import { formatDate } from "@/lib/format";

export default function SettingsPage() {
  const { user } = useAuth();
  const [currentRepo, setCurrentRepo] = useState<string>("");

  return (
    <ConsoleShell title="Settings">
      <div className="space-y-8 max-w-4xl">
        {/* Page Title */}
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-100 flex items-center gap-2.5">
            <SettingsIcon className="w-5 h-5 text-emerald-400" />
            <span>Profile & Console Settings</span>
          </h2>
          <p className="mt-1 text-xs font-mono text-zinc-400">
            Manage your GitHub identity link and default target repository
          </p>
        </div>

        {/* Profile Card */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 backdrop-blur-xl shadow-xl">
          <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-zinc-800">
            <UserIcon className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-zinc-100 uppercase font-mono tracking-wider">
              GitHub Profile
            </h3>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            {user?.avatar_url ? (
              <Image
                src={user.avatar_url}
                alt={user.login}
                width={80}
                height={80}
                className="w-20 h-20 rounded-2xl border border-zinc-700 shadow-lg object-cover ring-2 ring-emerald-500/20 shrink-0"
                unoptimized
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xl font-bold text-zinc-300 shrink-0">
                {user?.login?.slice(0, 2).toUpperCase() || "DP"}
              </div>
            )}

            <div className="flex-1 space-y-3 min-w-0 font-mono text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-zinc-500 block text-[11px]">
                    GitHub Login
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-semibold text-zinc-100 text-sm">
                      {user?.login || "—"}
                    </span>
                    {user?.login && (
                      <a
                        href={`https://github.com/${user.login}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-zinc-400 hover:text-zinc-200"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-zinc-500 block text-[11px]">
                    Account Created
                  </span>
                  <span className="text-zinc-300 mt-0.5 block flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-zinc-500" />
                    {formatDate(user?.created_at)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Repository Settings Card */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 backdrop-blur-xl shadow-xl">
          <div className="flex items-center gap-2.5 mb-4 pb-4 border-b border-zinc-800">
            <GitBranch className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-zinc-100 uppercase font-mono tracking-wider">
              Default GitHub Repository
            </h3>
          </div>

          <p className="text-xs text-zinc-400 mb-6 font-mono leading-relaxed">
            This repository is automatically pre-filled when launching test runs
            in any lab. You can always override it for individual runs.
          </p>

          <RepoForm
            initialRepo={currentRepo || undefined}
            onSaved={(newRepo) => setCurrentRepo(newRepo)}
          />
        </div>
      </div>
    </ConsoleShell>
  );
}
