
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";

type ReviewItem = {
  id: string;
  document_type?: string;
  legal_name?: string;
  status: string;
  review_notes?: string | null;
  created_at?: string;
  owner_id?: string;
  student_id?: string;
  document_path?: string;
};

export default function AdminDashboard() {
  const db = createClient();
  const [user, setUser] = useState<any>(null);
  const [centres, setCentres] = useState<ReviewItem[]>([]);
  const [students, setStudents] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const isAdmin = user?.app_metadata?.role === "admin";

  async function loadData() {
    setLoading(true);

    const [c, s] = await Promise.all([
      db.from("centre_documents")
        .select("*")
        .order("created_at", { ascending: false }),
      db.from("student_kyc")
        .select("*")
        .order("created_at", { ascending: false })
    ]);

    if (c.error || s.error) {
      setMessage(c.error?.message || s.error?.message || "Could not load records.");
    } else {
      setCentres(c.data || []);
      setStudents(s.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    db.auth.getUser().then(({ data }) => {
      setUser(data.user);
      if (data.user?.app_metadata?.role === "admin") {
        loadData();
      } else {
        setLoading(false);
      }
    });
  }, []);

  async function review(
    table: "centre_documents" | "student_kyc",
    id: string,
    status: "approved" | "rejected"
  ) {
    const { error } = await db
      .from(table)
      .update({
        status,
        review_notes: notes[id] || null
      })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Review status updated.");
    await loadData();
  }

  async function openDocument(path?: string) {
    if (!path) return;

    const bucket = path.includes("/") && centres.some(x => x.document_path === path)
      ? "classorbit-centre-docs"
      : "classorbit-kyc";

    const { data, error } = await db.storage
      .from(bucket)
      .createSignedUrl(path, 60);

    if (error || !data?.signedUrl) {
      setMessage(error?.message || "Unable to open document.");
      return;
    }

    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  if (loading) {
    return <main className="p-8">Loading admin dashboard…</main>;
  }

  if (!user) {
    return (
      <main className="p-8">
        Please <Link href="/" className="text-indigo-600 underline">sign in</Link>.
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-slate-50 p-8">
        <h1 className="text-2xl font-bold">Access denied</h1>
        <p className="mt-2">This page is only for authorised administrators.</p>
        <Link href="/" className="mt-4 inline-block text-indigo-600">Back to ClassOrbit</Link>
      </main>
    );
  }

  function recordCard(item: ReviewItem, table: "centre_documents" | "student_kyc") {
    return (
      <article key={item.id} className="mt-4 rounded-2xl border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold">
              {table === "centre_documents"
                ? item.document_type || "Centre document"
                : item.legal_name || "Student identity document"}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Submitted: {item.created_at ? new Date(item.created_at).toLocaleString() : "Date unavailable"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Reference: {item.id}
            </p>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold">
            {item.status}
          </span>
        </div>

        <button
          onClick={() => openDocument(item.document_path)}
          className="mt-3 rounded-lg border px-3 py-2 text-sm"
        >
          View private document
        </button>

        <textarea
          placeholder="Review notes (optional)"
          className="mt-3 w-full rounded-xl border p-3 text-sm"
          value={notes[item.id] || ""}
          onChange={e => setNotes(v => ({ ...v, [item.id]: e.target.value }))}
        />

        <div className="mt-3 flex gap-2">
          <button
            onClick={() => review(table, item.id, "approved")}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white"
          >
            Approve
          </button>
          <button
            onClick={() => review(table, item.id, "rejected")}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white"
          >
            Reject
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-indigo-700">← ClassOrbit</Link>

        <header className="mt-4 rounded-3xl bg-[#111936] p-7 text-white">
          <h1 className="text-3xl font-black">Admin Dashboard</h1>
          <p className="mt-2 text-slate-300">
            Review coaching centre documents and student identity submissions.
          </p>
        </header>

        {message && (
          <p className="mt-4 rounded-xl bg-indigo-50 p-3 text-sm">{message}</p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border bg-white p-5">
            <p className="text-sm text-slate-500">Centre documents</p>
            <p className="text-3xl font-black">{centres.length}</p>
          </div>
          <div className="rounded-2xl border bg-white p-5">
            <p className="text-sm text-slate-500">Student KYC</p>
            <p className="text-3xl font-black">{students.length}</p>
          </div>
        </div>

        <section className="mt-6">
          <h2 className="text-xl font-bold">Coaching centre verification</h2>
          {centres.length
            ? centres.map(item => recordCard(item, "centre_documents"))
            : <p className="mt-3 text-sm text-slate-500">No centre documents submitted.</p>}
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">Student identity verification</h2>
          {students.length
            ? students.map(item => recordCard(item, "student_kyc"))
            : <p className="mt-3 text-sm text-slate-500">No student KYC submissions.</p>}
        </section>

        <button
          onClick={loadData}
          className="mt-6 rounded-xl bg-indigo-600 px-5 py-3 font-bold text-white"
        >
          Refresh records
        </button>
      </div>
    </main>
  );
      }
