import { useState } from "react";
import { Briefcase, Plus, Trash2, Edit2, ExternalLink, Building2 } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils";

interface Job {
  id: string;
  company: string;
  position: string;
  location: string;
  status: "applied" | "interview" | "offer" | "rejected" | "saved";
  url: string;
  notes: string;
  appliedDate: string;
}

const statuses = [
  { value: "saved", label: "Saved", color: "bg-gray-500" },
  { value: "applied", label: "Applied", color: "bg-blue-500" },
  { value: "interview", label: "Interview", color: "bg-yellow-500" },
  { value: "offer", label: "Offer", color: "bg-green-500" },
  { value: "rejected", label: "Rejected", color: "bg-red-500" },
];

const JobTracker = () => {
  const [jobs, setJobs] = useLocalStorage<Job[]>("job-tracker", []);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");

  const [company, setCompany] = useState("");
  const [position, setPosition] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState<Job["status"]>("saved");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");

  const resetForm = () => {
    setCompany("");
    setPosition("");
    setLocation("");
    setStatus("saved");
    setUrl("");
    setNotes("");
    setEditingJob(null);
    setIsAdding(false);
  };

  const startAdd = () => { resetForm(); setIsAdding(true); };
  
  const startEdit = (job: Job) => {
    setCompany(job.company);
    setPosition(job.position);
    setLocation(job.location);
    setStatus(job.status);
    setUrl(job.url);
    setNotes(job.notes);
    setEditingJob(job);
  };

  const saveJob = () => {
    if (!company.trim() || !position.trim()) return;

    if (editingJob) {
      setJobs((prev) => prev.map((j) => j.id === editingJob.id ? { ...j, company, position, location, status, url, notes } : j));
    } else {
      setJobs((prev) => [{
        id: Date.now().toString(),
        company, position, location, status, url, notes,
        appliedDate: new Date().toISOString(),
      }, ...prev]);
    }
    resetForm();
  };

  const deleteJob = (id: string) => setJobs((prev) => prev.filter((j) => j.id !== id));

  const updateStatus = (id: string, newStatus: Job["status"]) => {
    setJobs((prev) => prev.map((j) => j.id === id ? { ...j, status: newStatus } : j));
  };

  const filteredJobs = filterStatus === "all" ? jobs : jobs.filter((j) => j.status === filterStatus);

  const stats = {
    total: jobs.length,
    applied: jobs.filter((j) => j.status === "applied").length,
    interviews: jobs.filter((j) => j.status === "interview").length,
    offers: jobs.filter((j) => j.status === "offer").length,
  };

  const isEditing = isAdding || editingJob !== null;

  return (
    <UtilityToolLayout
      title="Job Application Tracker"
      description="Track your job applications and statuses"
      icon={Briefcase}
      colorClass="bg-cyan-500"
    >
      {isEditing ? (
        <div className="max-w-xl mx-auto space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">{editingJob ? "Edit Application" : "Add Application"}</h2>
            <Button variant="ghost" onClick={resetForm}>Cancel</Button>
          </div>
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company name" />
            <Input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="Position title" />
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location (e.g., Remote, NYC)" />
            <Select value={status} onValueChange={(v) => setStatus(v as Job["status"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{statuses.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Job posting URL (optional)" />
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes..." className="min-h-[100px]" />
            <Button onClick={saveJob} className="w-full">Save Application</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-4 gap-4">
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-sm text-muted-foreground">Total</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-2xl font-bold text-blue-500">{stats.applied}</p>
              <p className="text-sm text-muted-foreground">Applied</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-2xl font-bold text-yellow-500">{stats.interviews}</p>
              <p className="text-sm text-muted-foreground">Interviews</p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-2xl font-bold text-green-500">{stats.offers}</p>
              <p className="text-sm text-muted-foreground">Offers</p>
            </div>
          </div>

          <div className="flex justify-between items-center flex-wrap gap-4">
            <div className="flex gap-2 flex-wrap">
              <Button variant={filterStatus === "all" ? "default" : "outline"} size="sm" onClick={() => setFilterStatus("all")}>All</Button>
              {statuses.map((s) => (
                <Button key={s.value} variant={filterStatus === s.value ? "default" : "outline"} size="sm" onClick={() => setFilterStatus(s.value)}>{s.label}</Button>
              ))}
            </div>
            <Button onClick={startAdd}><Plus className="h-4 w-4" /> Add Application</Button>
          </div>

          {filteredJobs.length === 0 ? (
            <div className="text-center py-12 rounded-xl border bg-card">
              <Briefcase className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No applications yet. Start tracking!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredJobs.map((job) => {
                const statusInfo = statuses.find((s) => s.value === job.status)!;
                return (
                  <div key={job.id} className="rounded-xl border bg-card p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <h3 className="font-semibold">{job.position}</h3>
                          <p className="text-sm text-muted-foreground">{job.company} • {job.location}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select value={job.status} onValueChange={(v) => updateStatus(job.id, v as Job["status"])}>
                          <SelectTrigger className="w-[130px]">
                            <div className="flex items-center gap-2">
                              <div className={cn("h-2 w-2 rounded-full", statusInfo.color)} />
                              <span>{statusInfo.label}</span>
                            </div>
                          </SelectTrigger>
                          <SelectContent>{statuses.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                        </Select>
                        {job.url && (
                          <Button variant="ghost" size="icon" asChild>
                            <a href={job.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /></a>
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => startEdit(job)}><Edit2 className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteJob(job.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                    {job.notes && <p className="mt-3 text-sm text-muted-foreground border-t pt-3">{job.notes}</p>}
                    <p className="text-xs text-muted-foreground mt-2">Added {new Date(job.appliedDate).toLocaleDateString()}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </UtilityToolLayout>
  );
};

export default JobTracker;
