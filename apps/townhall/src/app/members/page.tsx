"use client";

import React, { useEffect, useState } from "react";
import { Users, ShieldCheck, Mail, CheckCircle2, User } from "lucide-react";

export default function MembersPage() {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/members")
      .then(r => r.json())
      .then(data => setMembers(data.members || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2">
          <Users className="w-6 h-6 text-primary-600" />
          <span>Cooperative Membership Directory</span>
        </h1>
        <p className="text-sm text-neutral-600 mt-1">
          Registered worker-owners, consumer members, and delegates with cryptographic voting rights.
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-neutral-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mb-2"></div>
          <p className="text-sm">Reading membership roster from LDAP directory...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map(member => (
            <div
              key={member.id || member.username}
              className="bg-white rounded-xl border border-neutral-200 shadow-sm p-5 space-y-3 hover:border-primary-300 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-800 font-bold flex items-center justify-center text-sm">
                    {member.name ? member.name[0] : "M"}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-neutral-900">{member.name}</h2>
                    <span className="text-xs text-neutral-500 font-mono">@{member.username || member.id}</span>
                  </div>
                </div>

                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-neutral-100 text-neutral-700">
                  {member.role || "Member"}
                </span>
              </div>

              <div className="text-xs text-neutral-600 space-y-1 pt-1">
                <div className="text-neutral-500 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-primary-600" />
                  <span>{member.title || "Voting Member"}</span>
                </div>
                {member.email && (
                  <div className="text-neutral-500 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-neutral-400" />
                    <span>{member.email}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-400">
                <span>Voting Weight: <strong>1.0 (Equal)</strong></span>
                <span className="text-primary-600 font-medium">Active Member</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
