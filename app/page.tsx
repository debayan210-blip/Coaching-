
"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "../lib/supabase/client";
import {
  GraduationCap, Search, ArrowRight, MapPin, ShieldCheck, BookOpen,
  Building2, CalendarDays, Menu, X, Sparkles, Star, CheckCircle2,
  Compass, Users, Clock3, ChevronRight, BadgeCheck, FileCheck2
} from "lucide-react";

const groups = [
  ["Engineering", ["JEE Main", "JEE Advanced", "WBJEE", "GATE"]],
  ["Medical", ["NEET UG", "NEET PG"]],
  ["Government & Civil Services", ["UPSC CSE", "WBCS", "SSC CGL", "SSC CHSL", "SSC MTS", "WB Police", "Kolkata Police"]],
  ["Banking & Insurance", ["IBPS PO", "IBPS Clerk", "SBI PO", "SBI Clerk", "RBI"]],
  ["Railway", ["RRB NTPC", "RRB Group D", "RRB ALP"]],
  ["Defence", ["NDA", "CDS", "AFCAT", "Agniveer"]],
  ["Management & Law", ["CAT", "XAT", "CLAT", "MAT"]]
] as const;

const categories = ["All", ...groups.flatMap(g => [...g[1]])];

type Course = {
  id: string;
  title: string;
  category: string;
  description: string | null;
  monthly_fee: number;
  mode: string;
  centre_id: string;
  centres?: {
    name: string;
    city: string;
    verification_status: string
  } | null;
  batches?: {
    id: string;
    batch_name: string;
    available_seats: number;
    total_seats: number
  }[];
};

export default function Home() {
  const db = useMemo(() => createClient(), []);
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [tab, setTab] = useState("Discover");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [role, setRole] = useState<"student" | "centre">("student");
  const [centreName, setCentreName] = useState("");
  const [city, setCity] = useState("Kolkata");
  const [courseTitle, setCourseTitle] = useState("");
  const [courseCategory, setCourseCategory] = useState("NEET UG");
  const [fee, setFee] = useState("3000");
  const [batchName, setBatchName] = useState("Regular batch");
  const [seats, setSeats] = useState("30");
  const [mobile, setMobile] = useState(false);

  async function loadCourses() {
    const { data, error } = await db.from("courses")
      .select("id,title,category,description,monthly_fee,mode,centre_id,centres(name,city,verification_status),batches(id,batch_name,available_seats,total_seats)")
      .eq("published", true)
      .order("created_at", { ascending: false });

    if (error) setNotice(error.message);
    else setCourses((data || []) as any);
  }

  async function loadAccount(id: string) {
    const [{ data: p }, { data: b }] = await Promise.all([
      db.from("profiles").select("*").eq("id", id).maybeSingle(),
      db.from("bookings")
        .select("*,batches(batch_name,courses(title,centres(name,city)))")
        .eq("student_id", id)
        .order("created_at", { ascending: false })
    ]);

    setProfile(p);
    setBookings(b || []);
  }

  useEffect(() => {
    db.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session?.user) loadAccount(data.session.user.id);
    });

    loadCourses();

    const { data: l } = db.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (s?.user) loadAccount(s.user.id);
      else {
        setProfile(null);
        setBookings([]);
      }
    });

    return () => l.subscription.unsubscribe();
  }, [db]);

  async function auth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    try {
      if (authMode === "signup") {
        const { error } = await db.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, role } }
        });

        if (error) throw error;
        setNotice("Account created. Check your email to confirm it.");
      } else {
        const { error } = await db.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;
        setNotice("Signed in successfully.");
      }
    } catch (e: any) {
      setNotice(e.message || "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  async function book(batchId: string, monthlyFee: number) {
    if (!session?.user) {
      setNotice("Please sign in before requesting a seat.");
      setTab("Account");
      return;
    }

    const name = profile?.full_name ||
      session.user.user_metadata?.full_name || "Student";
    const tel = profile?.phone || phone;

    if (!tel) {
      setNotice("Add your phone number in your profile before booking.");
      setTab("Account");
      return;
    }

    setBusy(true);

    const { error } = await db.from("bookings").insert({
      student_id: session.user.id,
      batch_id: batchId,
      student_name: name,
      student_phone: tel,
      duration_months: 6,
      monthly_fee: monthlyFee,
      commission_rate: 15
    });

    setNotice(error
      ? error.message
      : "Booking request submitted. The centre will review it.");

    if (!error) loadAccount(session.user.id);
    setBusy(false);
  }

  async function saveProfile() {
    if (!session?.user) return;

    const { error } = await db.from("profiles")
      .update({
        full_name: fullName || profile?.full_name,
        phone
      })
      .eq("id", session.user.id);

    setNotice(error ? error.message : "Profile updated.");
    if (!error) loadAccount(session.user.id);
  }

  async function register(e: React.FormEvent) {
    e.preventDefault();

    if (!session?.user) {
      setNotice("Sign in first using a Centre account.");
      setTab("Account");
      return;
    }

    setBusy(true);

    const { error } = await db.from("centres").insert({
      owner_id: session.user.id,
      name: centreName,
      city,
      verification_status: "pending"
    });

    setNotice(error
      ? error.message
      : "Centre application submitted for verification.");

    setBusy(false);
  }

  async function addCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.user) return;

    const { data: c } = await db.from("centres")
      .select("id")
      .eq("owner_id", session.user.id)
      .maybeSingle();

    if (!c) {
      setNotice("Register your centre first.");
      return;
    }

    const { data: x, error } = await db.from("courses").insert({
      centre_id: c.id,
      title: courseTitle,
      category: courseCategory,
      monthly_fee: Number(fee),
      minimum_duration_months: 6,
      mode: "offline",
      published: false
    }).select().single();

    if (error) {
      setNotice(error.message);
      return;
    }

    const { error: be } = await db.from("batches").insert({
      course_id: x.id,
      batch_name: batchName,
      total_seats: Number(seats),
      available_seats: Number(seats)
    });

    setNotice(be
      ? be.message
      : "Course and batch saved. They remain unpublished pending the existing publishing workflow.");
  }

  const filtered = courses.filter(c =>
    (category === "All" ||
      c.category.toLowerCase() === category.toLowerCase()) &&
    `${c.title} ${c.category} ${c.centres?.name || ""} ${c.centres?.city || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const nav = ["Discover", "My Bookings", "For Centres", "Account"];

  const go = (x: string) => {
    setTab(x);
    setMobile(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const input =
    "mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-medium outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

  const field = "block text-sm font-semibold text-slate-700";

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8fc] text-slate-900">

      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">

          <button onClick={() => go("Discover")} className="flex items-center gap-3 text-left">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white shadow-lg shadow-indigo-200">
              <GraduationCap size={25}/>
            </span>
            <span className="text-xl font-black tracking-tight">
              Class<span className="text-violet-600">Orbit</span>
              <small className="mt-0.5 block text-[9px] font-bold uppercase tracking-[.25em] text-slate-400">
                Learn · Choose · Grow
              </small>
            </span>
          </button>

          <nav className="hidden items-center gap-1 lg:flex">
            {nav.map(n => (
              <button key={n} onClick={() => go(n)}
                className={`rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                  tab === n
                    ? "bg-violet-50 text-violet-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}>
                {n}
              </button>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <a href="/verification" className="rounded-full border border-violet-200 px-4 py-2.5 text-sm font-bold text-violet-700 transition hover:bg-violet-50">
              <FileCheck2 className="mr-1.5 inline" size={15}/> Verify documents
            </a>

            {session
              ? <button onClick={() => db.auth.signOut()} className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-bold text-white">Sign out</button>
              : <button onClick={() => go("Account")} className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-bold text-white">Sign in <ArrowRight className="ml-1 inline" size={15}/></button>
            }
          </div>

          <button aria-label="Open menu" className="rounded-xl border border-slate-200 p-2.5 lg:hidden" onClick={() => setMobile(!mobile)}>
            {mobile ? <X/> : <Menu/>}
          </button>
        </div>

        {mobile && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 shadow-xl lg:hidden">
            {nav.map(n => (
              <button key={n} onClick={() => go(n)} className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold text-slate-700 hover:bg-violet-50">{n}</button>
            ))}
            <a href="/verification" className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-violet-700 hover:bg-violet-50">
              <FileCheck2 className="mr-2 inline" size={16}/> Verify documents
            </a>
          </div>
        )}
      </header>

      {notice && (
        <div className="mx-auto mt-4 flex max-w-7xl items-center justify-between rounded-2xl border border-violet-100 bg-violet-50 px-5 py-3 text-sm text-violet-900">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="Dismiss"><X size={17}/></button>
        </div>
      )}

      {tab === "Discover" && <>
        <section className="relative isolate bg-[#10132d] text-white">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_20%,rgba(124,58,237,.35),transparent_38%),radial-gradient(ellipse_at_85%_65%,rgba(14,165,233,.22),transparent_38%)]"/>

          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-24">

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.08] px-4 py-2 text-[10px] font-bold uppercase tracking-[.2em] text-violet-200">
                <Sparkles size={14}/> India's coaching discovery marketplace
              </div>

              <h1 className="mt-7 max-w-3xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-[4.15rem]">
                Find the right class.<br/>
                <span className="bg-gradient-to-r from-violet-300 via-indigo-200 to-cyan-200 bg-clip-text text-transparent">
                  Build your future.
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
                Discover trusted coaching centres, compare courses and take the next step towards the future you want.
              </p>

              <div className="mt-8 flex max-w-2xl flex-col gap-2 rounded-[1.35rem] bg-white p-2 shadow-2xl shadow-black/20 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
                  <Search className="shrink-0 text-violet-600" size={21}/>
                  <input value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="Search exams, courses or institutes..."
                    className="w-full min-w-0 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"/>
                </div>

                <button onClick={() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth" })}
                  className="rounded-xl bg-violet-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700">
                  Explore courses <ArrowRight className="ml-2 inline" size={16}/>
                </button>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-slate-300 sm:text-sm">
                <span><CheckCircle2 className="mr-2 inline text-emerald-300" size={16}/> Verified institute profiles</span>
                <span><Compass className="mr-2 inline text-cyan-300" size={16}/> Courses across India</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-xl lg:pl-5">
              <div className="absolute -right-5 -top-7 h-36 w-36 rounded-full bg-violet-500/30 blur-3xl"/>

              <div className="relative rounded-[2rem] border border-white/15 bg-white/[.08] p-3 shadow-2xl shadow-black/30 backdrop-blur-xl">
                <div className="rounded-[1.5rem] bg-gradient-to-br from-violet-500 via-indigo-600 to-blue-700 p-6 sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-white/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em]">Your next chapter</span>
                    <Sparkles size={20} className="text-violet-100"/>
                  </div>

                  <div className="mt-12 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                      <GraduationCap size={24}/>
                      <p className="mt-6 text-2xl font-black">Learn</p>
                      <p className="mt-1 text-xs text-indigo-100">Find your course</p>
                    </div>

                    <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
                      <Building2 size={24}/>
                      <p className="mt-6 text-2xl font-black">Compare</p>
                      <p className="mt-1 text-xs text-indigo-100">Explore institutes</p>
                    </div>

                    <div className="col-span-2 rounded-2xl bg-white p-4 text-slate-900">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-violet-600">One platform</p>
                          <p className="mt-1 text-lg font-black">Many ways to move ahead.</p>
                        </div>
                        <span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-700"><ArrowRight/></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-5 -left-2 hidden items-center gap-3 rounded-2xl border border-white/20 bg-white p-3 text-slate-900 shadow-xl sm:flex">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><BadgeCheck/></span>
                <span><b className="block text-sm">A smarter way to choose</b><small className="text-xs text-slate-500">Explore. Compare. Enrol.</small></span>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto -mt-7 max-w-7xl px-5 sm:px-8 lg:px-8">
          <div className="grid gap-3 rounded-3xl border border-slate-200/70 bg-white p-4 shadow-xl shadow-slate-200/60 sm:grid-cols-3 sm:p-5">
            <button onClick={() => go("Discover")} className="flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-violet-50">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-100 text-violet-700"><Search/></span>
              <span><b className="block text-sm">Explore courses</b><small className="text-xs text-slate-500">Find the right learning path</small></span>
              <ChevronRight className="ml-auto text-slate-400"/>
            </button>

            <button onClick={() => go("For Centres")} className="flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-indigo-50">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><Building2/></span>
              <span><b className="block text-sm">List your centre</b><small className="text-xs text-slate-500">Reach more students</small></span>
              <ChevronRight className="ml-auto text-slate-400"/>
            </button>

            <a href="/verification" className="flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-emerald-50">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700"><FileCheck2/></span>
              <span><b className="block text-sm">Verify documents</b><small className="text-xs text-slate-500">Complete your verification</small></span>
              <ChevronRight className="ml-auto text-slate-400"/>
            </a>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[.22em] text-violet-600">Find your direction</p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Explore by exam category</h2>
              <p className="mt-2 text-sm text-slate-500">Start with the goal you are working towards.</p>
            </div>
            <span className="hidden text-sm font-semibold text-slate-400 sm:block">Choose a category to filter courses</span>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g, i) => (
              <div key={g[0]} className="group rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-xl hover:shadow-violet-100/70">
                <div className="flex items-center justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-50 to-indigo-100 text-violet-700">
                    {i === 0 ? <GraduationCap/> : i === 2 ? <ShieldCheck/> : i === 3 ? <Star/> : <BookOpen/>}
                  </span>
                  <span className="text-xs font-bold text-slate-300">0{i + 1}</span>
                </div>

                <h3 className="mt-5 text-lg font-extrabold">{g[0]}</h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  {g[1].map(x => (
                    <button key={x}
                      onClick={() => {
                        setCategory(x);
                        document.getElementById("results")?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="rounded-full bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-600 transition hover:bg-violet-600 hover:text-white">
                      {x}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="results" className="scroll-mt-24 bg-white py-16">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[.22em] text-violet-600">Discover learning</p>
                <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Courses & coaching centres</h2>
                <p className="mt-2 text-sm text-slate-500">Compare options and request a seat with confidence.</p>
              </div>
              <span className="rounded-full bg-violet-50 px-4 py-2 text-xs font-bold text-violet-700">{filtered.length} results</span>
            </div>

            <div className="my-7 flex gap-2 overflow-x-auto pb-2">
              {categories.map(x => (
                <button key={x} onClick={() => setCategory(x)}
                  className={`shrink-0 rounded-full px-4 py-2.5 text-xs font-bold transition ${
                    category === x
                      ? "bg-violet-600 text-white shadow-md shadow-violet-200"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:text-violet-700"
                  }`}>
                  {x}
                </button>
              ))}
            </div>

            {filtered.length === 0
              ? <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-100 text-violet-700"><BookOpen size={27}/></span>
                  <h3 className="mt-5 text-xl font-black">No published courses yet</h3>
                  <p className="mt-2 text-sm text-slate-500">Courses appear here when centres publish their listings.</p>
                  <button onClick={() => go("For Centres")} className="mt-5 rounded-full bg-slate-950 px-5 py-3 text-sm font-bold text-white">List your centre <ArrowRight className="ml-2 inline" size={15}/></button>
                </div>
              : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map(c => (
                    <article key={c.id} className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                      <div className="relative flex h-32 items-end justify-between overflow-hidden bg-gradient-to-br from-[#29205d] via-violet-700 to-indigo-500 p-5 text-white">
                        <div className="absolute -right-6 -top-12 h-40 w-40 rounded-full border-[22px] border-white/10"/>
                        <b className="relative rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] uppercase tracking-wider">{c.category}</b>
                        <GraduationCap className="relative" size={31}/>
                      </div>

                      <div className="p-5">
                        <h3 className="text-lg font-black">{c.title}</h3>
                        <p className="mt-2 text-sm text-slate-500">
                          <MapPin className="mr-1 inline" size={14}/>
                          {c.centres?.name || "Coaching centre"} · {c.centres?.city || "India"}
                        </p>

                        <div className="mt-5 flex items-end justify-between">
                          <p className="text-2xl font-black">
                            ₹{Number(c.monthly_fee).toLocaleString("en-IN")}
                            <span className="text-xs font-medium text-slate-400"> / month</span>
                          </p>
                          {c.centres?.verification_status === "approved" &&
                            <span className="text-[10px] font-bold text-emerald-700">
                              <BadgeCheck className="mr-1 inline" size={14}/> Verified
                            </span>
                          }
                        </div>

                        <div className="mt-4 space-y-2">
                          {(c.batches || []).map(b => (
                            <div key={b.id} className="rounded-2xl bg-slate-50 p-3">
                              <div className="flex justify-between text-sm">
                                <b>{b.batch_name}</b>
                                <span className="text-xs font-semibold text-emerald-700">{b.available_seats} seats</span>
                              </div>
                              <button disabled={busy || b.available_seats < 1}
                                onClick={() => book(b.id, Number(c.monthly_fee))}
                                className="mt-3 w-full rounded-xl bg-slate-950 py-3 text-sm font-bold text-white transition hover:bg-violet-700 disabled:opacity-50">
                                Request a seat <ArrowRight className="ml-1 inline" size={14}/>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
            }
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-8">
          <div className="overflow-hidden rounded-[2rem] bg-gradient-to-r from-violet-700 via-indigo-700 to-[#172554] p-7 text-white sm:p-10 lg:flex lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-200">For coaching institutes</p>
              <h2 className="mt-3 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">Great teaching deserves to be discovered.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-indigo-100">Create your institute profile, add courses and connect with students looking for their next step.</p>
            </div>
            <button onClick={() => go("For Centres")} className="mt-7 shrink-0 rounded-full bg-white px-6 py-3.5 text-sm font-extrabold text-violet-800 transition hover:bg-violet-50 lg:mt-0">
              List your centre <ArrowRight className="ml-2 inline" size={16}/>
            </button>
          </div>
        </section>
      </>}

      {tab === "Account" && (
        <section className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl shadow-slate-200/60 md:grid-cols-2">
          <div className="bg-[#11132f] p-8 text-white md:p-11">
            <GraduationCap size={38}/>
            <p className="mt-10 text-xs font-bold uppercase tracking-[.2em] text-violet-300">Your ClassOrbit account</p>
            <h1 className="mt-4 text-3xl font-black leading-tight">{session ? "Welcome back." : "Your learning journey starts here."}</h1>
            <p className="mt-4 text-sm leading-7 text-slate-300">Manage your profile, booking requests and coaching centre connections in one place.</p>
            <div className="mt-10 space-y-3 text-sm text-slate-300">
              <p><CheckCircle2 className="mr-2 inline text-emerald-300"/> Track your course requests</p>
              <p><ShieldCheck className="mr-2 inline text-emerald-300"/> Keep your documents verified</p>
            </div>
          </div>

          <div className="p-7 md:p-10">
            <h2 className="text-2xl font-black">{session ? "Profile details" : "Welcome to ClassOrbit"}</h2>

            {session
              ? <div className="mt-6 space-y-4">
                  <p className="text-sm text-slate-500">{session.user.email}</p>
                  <label className={field}>Full name
                    <input value={fullName} onChange={e => setFullName(e.target.value)} className={input}/>
                  </label>
                  <label className={field}>Phone number
                    <input value={phone || profile?.phone || ""} onChange={e => setPhone(e.target.value)} className={input}/>
                  </label>
                  <button onClick={saveProfile} className="rounded-full bg-violet-600 px-6 py-3 font-bold text-white">Save profile</button>
                  <button onClick={() => db.auth.signOut()} className="ml-2 rounded-full border px-6 py-3 font-bold">Sign out</button>
                </div>
              : <form onSubmit={auth} className="mt-6 space-y-4">
                  <div className="flex rounded-2xl bg-slate-100 p-1">
                    <button type="button" onClick={() => setAuthMode("signup")} className={`flex-1 rounded-xl py-3 text-sm font-bold ${authMode === "signup" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>Create account</button>
                    <button type="button" onClick={() => setAuthMode("login")} className={`flex-1 rounded-xl py-3 text-sm font-bold ${authMode === "login" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>Sign in</button>
                  </div>

                  {authMode === "signup" && <>
                    <label className={field}>Full name
                      <input required value={fullName} onChange={e => setFullName(e.target.value)} className={input}/>
                    </label>
                    <label className={field}>I am a
                      <select value={role} onChange={e => setRole(e.target.value as any)} className={input}>
                        <option value="student">Student</option>
                        <option value="centre">Coaching centre owner</option>
                      </select>
                    </label>
                  </>}

                  <label className={field}>Email
                    <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className={input}/>
                  </label>
                  <label className={field}>Password
                    <input required minLength={6} type="password" value={password} onChange={e => setPassword(e.target.value)} className={input}/>
                  </label>

                  <button disabled={busy} className="w-full rounded-2xl bg-violet-600 py-4 text-sm font-extrabold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 disabled:opacity-50">
                    {busy ? "Please wait…" : authMode === "signup" ? "Create account" : "Sign in"}
                    <ArrowRight className="ml-2 inline" size={16}/>
                  </button>
                </form>
            }
          </div>
        </section>
      )}

      {tab === "My Bookings" && (
        <section className="mx-auto max-w-4xl">
          <p className="text-xs font-black uppercase tracking-[.2em] text-violet-600">Student dashboard</p>
          <h1 className="mt-3 text-4xl font-black">My bookings</h1>

          {!session
            ? <div className="mt-7 rounded-3xl border bg-white p-9 text-center">
                Sign in to view bookings.
                <button onClick={() => go("Account")} className="font-bold text-violet-700">Sign in</button>
              </div>
            : bookings.length === 0
              ? <div className="mt-7 rounded-3xl border bg-white p-12 text-center">
                  <CalendarDays className="mx-auto text-violet-600" size={30}/>
                  <p className="mt-4 font-bold">No booking requests yet</p>
                </div>
              : <div className="mt-7 grid gap-3">
                  {bookings.map(b => (
                    <div key={b.id} className="rounded-2xl border bg-white p-5">
                      <b>{b.batches?.courses?.title}</b>
                      <p className="mt-1 text-sm text-slate-500">{b.batches?.courses?.centres?.name} · {b.batches?.batch_name}</p>
                      <p className="mt-3 text-sm font-bold">₹{Number(b.total_amount).toLocaleString("en-IN")} · {b.duration_months} months · {b.status}</p>
                    </div>
                  ))}
                </div>
          }
        </section>
      )}

      {tab === "For Centres" && (
        <section className="mx-auto max-w-5xl">
          <p className="text-xs font-black uppercase tracking-[.2em] text-violet-600">Partner with ClassOrbit</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight">Centre workspace</h1>
          <p className="mt-2 text-sm text-slate-500">Register your institute and add courses and batches.</p>

          <div className="mt-7 grid gap-5 lg:grid-cols-2">
            <form onSubmit={register} className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
              <Building2 className="text-violet-600" size={28}/>
              <h2 className="mt-4 text-xl font-black">Register your coaching centre</h2>

              <label className={`${field} mt-6`}>Centre name
                <input required value={centreName} onChange={e => setCentreName(e.target.value)} className={input}/>
              </label>

              <label className={`${field} mt-4`}>City
                <input required value={city} onChange={e => setCity(e.target.value)} className={input}/>
              </label>

              <button className="mt-6 rounded-full bg-violet-600 px-6 py-3 font-bold text-white">Submit for verification</button>
            </form>

            <form onSubmit={addCourse} className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
              <BookOpen className="text-emerald-600" size={28}/>
              <h2 className="mt-4 text-xl font-black">Add a course & batch</h2>

              <label className={`${field} mt-6`}>Course title
                <input required value={courseTitle} onChange={e => setCourseTitle(e.target.value)} className={input}/>
              </label>

              <label className={`${field} mt-4`}>Exam category
                <select value={courseCategory} onChange={e => setCourseCategory(e.target.value)} className={input}>
                  {categories.slice(1).map(x => <option key={x}>{x}</option>)}
                </select>
              </label>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className={field}>Monthly fee
                  <input type="number" min="1" value={fee} onChange={e => setFee(e.target.value)} className={input}/>
                </label>
                <label className={field}>Total seats
                  <input type="number" min="1" value={seats} onChange={e => setSeats(e.target.value)} className={input}/>
                </label>
              </div>

              <label className={`${field} mt-4`}>Batch name
                <input required value={batchName} onChange={e => setBatchName(e.target.value)} className={input}/>
              </label>

              <button className="mt-6 rounded-full bg-slate-950 px-6 py-3 font-bold text-white">Save course</button>
            </form>
          </div>

          <a href="/verification" className="mt-5 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-5 py-3 text-sm font-bold text-violet-700">
            <FileCheck2 size={17}/> Upload centre verification documents
          </a>
        </section>
      )}

      <footer className="mt-16 border-t border-slate-200 bg-white px-5 py-10 text-center">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="text-left">
            <b className="text-lg font-black">Class<span className="text-violet-600">Orbit</span></b>
            <p className="mt-1 text-xs text-slate-400">Learn · Choose · Grow</p>
          </div>

          <div className="flex flex-wrap justify-center gap-5 text-xs font-semibold text-slate-500">
            <button onClick={() => go("Discover")}>Explore</button>
            <button onClick={() => go("For Centres")}>For centres</button>
            <a href="/verification">Document verification</a>
            <a href="/admin">Admin</a>
          </div>

          <p className="text-xs text-slate-400">© 2026 ClassOrbit. All rights reserved.</p>
        </div>
      </footer>
    </main>
  );
}
