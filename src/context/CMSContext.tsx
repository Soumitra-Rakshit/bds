"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import {
  siteContent,
  TournamentItem,
  CircuitTournamentItem,
  NoticeItem,
  LeadershipMember,
} from "@/content/siteContent";
import { RegistrationRecord, getRegistrations, updateRegistrationStatus as updateSupabaseRegStatus } from "@/lib/supabase";

export interface ResourceItem {
  id: string;
  title: string;
  category: "Handbook" | "Rubric" | "Motions" | "Constitution";
  format: "PDF" | "DOCX" | "Link";
  fileUrl?: string;
  description: string;
  updatedAt: string;
}

export interface SiteBrand {
  name: string;
  shortName: string;
  sloganBn: string;
  sloganEn: string;
  foundingYear: number;
  tagline: string;
  overview: string;
}

export interface SiteContact {
  office: string;
  phone: string;
  email: string;
  officeHours: string;
}

export interface SiteSocials {
  facebook: string;
  youtube: string;
  linkedin: string;
}

interface CMSContextType {
  // Data
  brand: SiteBrand;
  contact: SiteContact;
  socials: SiteSocials;
  tournaments: TournamentItem[];
  circuitTournaments: CircuitTournamentItem[];
  notices: NoticeItem[];
  leadership: LeadershipMember[];
  resources: ResourceItem[];
  registrations: RegistrationRecord[];

  // Mutators
  updateBrand: (b: Partial<SiteBrand>) => void;
  updateContact: (c: Partial<SiteContact>) => void;
  updateSocials: (s: Partial<SiteSocials>) => void;

  // Tournaments
  addTournament: (t: Omit<TournamentItem, "id">) => void;
  updateTournament: (id: string, t: Partial<TournamentItem>) => void;
  deleteTournament: (id: string) => void;

  // Circuit Tournaments
  addCircuitTournament: (c: Omit<CircuitTournamentItem, "id">) => void;
  updateCircuitTournament: (id: string, c: Partial<CircuitTournamentItem>) => void;
  deleteCircuitTournament: (id: string) => void;
  approveCircuitTournament: (id: string) => void;

  // Notices
  addNotice: (n: Omit<NoticeItem, "id">) => void;
  updateNotice: (id: string, n: Partial<NoticeItem>) => void;
  deleteNotice: (id: string) => void;

  // Leadership
  addLeadership: (l: Omit<LeadershipMember, "id">) => void;
  updateLeadership: (id: string, l: Partial<LeadershipMember>) => void;
  deleteLeadership: (id: string) => void;

  // Resources
  addResource: (r: Omit<ResourceItem, "id">) => void;
  updateResource: (id: string, r: Partial<ResourceItem>) => void;
  deleteResource: (id: string) => void;

  // Registrations
  refreshRegistrations: () => Promise<void>;
  changeRegistrationStatus: (id: string, status: RegistrationRecord["status"]) => Promise<void>;
  deleteRegistration: (id: string) => void;

  // Reset
  resetToDefaults: () => void;
}

const STORAGE_KEY = "bds_cms_master_data_v2";

const initialResources: ResourceItem[] = [
  {
    id: "res-1",
    title: "Official Asian Parliamentary (AP 3v3) Rulebook & Guidelines",
    category: "Handbook",
    format: "PDF",
    fileUrl: "https://bds.org.bd/docs/ap-rulebook-2026.pdf",
    description: "Standard 3v3 speaker roles, points of information (POI), reply speech rules, and adjudicator guidelines.",
    updatedAt: "Jan 2026",
  },
  {
    id: "res-2",
    title: "National Debate Adjudication & Scoring Rubric",
    category: "Rubric",
    format: "PDF",
    fileUrl: "https://bds.org.bd/docs/adjudication-rubric.pdf",
    description: "Standard speaker score scale (68–82), matter-manner-method weights, and constructive feedback guidelines.",
    updatedAt: "Feb 2026",
  },
  {
    id: "res-3",
    title: "BDS National Motion Archive (2020–2026)",
    category: "Motions",
    format: "PDF",
    fileUrl: "https://bds.org.bd/docs/motion-archive.pdf",
    description: "Compendium of 400+ categorized motions spanning economics, geopolitics, constitution, technology, and philosophy.",
    updatedAt: "2026",
  },
  {
    id: "res-4",
    title: "Constitution & Institutional Bylaws of BDS",
    category: "Constitution",
    format: "PDF",
    fileUrl: "https://bds.org.bd/docs/bds-constitution.pdf",
    description: "The founding legal charter, democratic voting rules, district wing mandates, and member rights.",
    updatedAt: "Amended 2024",
  },
];

const CMSContext = createContext<CMSContextType | undefined>(undefined);

export function CMSProvider({ children }: { children: React.ReactNode }) {
  const [brand, setBrand] = useState<SiteBrand>(siteContent.brand);
  const [contact, setContact] = useState<SiteContact>(siteContent.contact);
  const [socials, setSocials] = useState<SiteSocials>(siteContent.socials);
  const [tournaments, setTournaments] = useState<TournamentItem[]>(siteContent.tournaments);
  const [circuitTournaments, setCircuitTournaments] = useState<CircuitTournamentItem[]>(siteContent.circuitTournaments);
  const [notices, setNotices] = useState<NoticeItem[]>(siteContent.notices);
  const [leadership, setLeadership] = useState<LeadershipMember[]>(siteContent.leadership);
  const [resources, setResources] = useState<ResourceItem[]>(initialResources);
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);

  // Initialize from LocalStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.brand) setBrand(parsed.brand);
        if (parsed.contact) setContact(parsed.contact);
        if (parsed.socials) setSocials(parsed.socials);
        if (parsed.tournaments) setTournaments(parsed.tournaments);
        if (parsed.circuitTournaments) setCircuitTournaments(parsed.circuitTournaments);
        if (parsed.notices) setNotices(parsed.notices);
        if (parsed.leadership) setLeadership(parsed.leadership);
        if (parsed.resources) setResources(parsed.resources);
      }
    } catch (e) {
      console.warn("Could not load stored CMS data:", e);
    }

    // Load registrations
    getRegistrations().then(setRegistrations);
  }, []);

  // Save to LocalStorage whenever content changes
  const saveAll = (data: {
    brand?: SiteBrand;
    contact?: SiteContact;
    socials?: SiteSocials;
    tournaments?: TournamentItem[];
    circuitTournaments?: CircuitTournamentItem[];
    notices?: NoticeItem[];
    leadership?: LeadershipMember[];
    resources?: ResourceItem[];
  }) => {
    try {
      const current = {
        brand: data.brand || brand,
        contact: data.contact || contact,
        socials: data.socials || socials,
        tournaments: data.tournaments || tournaments,
        circuitTournaments: data.circuitTournaments || circuitTournaments,
        notices: data.notices || notices,
        leadership: data.leadership || leadership,
        resources: data.resources || resources,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (e) {
      console.warn("Failed to persist CMS data to localStorage:", e);
    }
  };

  // Mutators
  const updateBrand = (b: Partial<SiteBrand>) => {
    setBrand((prev) => {
      const updated = { ...prev, ...b };
      saveAll({ brand: updated });
      return updated;
    });
  };

  const updateContact = (c: Partial<SiteContact>) => {
    setContact((prev) => {
      const updated = { ...prev, ...c };
      saveAll({ contact: updated });
      return updated;
    });
  };

  const updateSocials = (s: Partial<SiteSocials>) => {
    setSocials((prev) => {
      const updated = { ...prev, ...s };
      saveAll({ socials: updated });
      return updated;
    });
  };

  // Tournaments
  const addTournament = (t: Omit<TournamentItem, "id">) => {
    const newTournament: TournamentItem = {
      ...t,
      id: `tourn-${Date.now()}`,
    };
    setTournaments((prev) => {
      const updated = [newTournament, ...prev];
      saveAll({ tournaments: updated });
      return updated;
    });
  };

  const updateTournament = (id: string, t: Partial<TournamentItem>) => {
    setTournaments((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, ...t } : item));
      saveAll({ tournaments: updated });
      return updated;
    });
  };

  const deleteTournament = (id: string) => {
    setTournaments((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveAll({ tournaments: updated });
      return updated;
    });
  };

  // Circuit Tournaments
  const addCircuitTournament = (c: Omit<CircuitTournamentItem, "id">) => {
    const newCircuit: CircuitTournamentItem = {
      ...c,
      id: `circuit-${Date.now()}`,
    };
    setCircuitTournaments((prev) => {
      const updated = [newCircuit, ...prev];
      saveAll({ circuitTournaments: updated });
      return updated;
    });
  };

  const updateCircuitTournament = (id: string, c: Partial<CircuitTournamentItem>) => {
    setCircuitTournaments((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, ...c } : item));
      saveAll({ circuitTournaments: updated });
      return updated;
    });
  };

  const deleteCircuitTournament = (id: string) => {
    setCircuitTournaments((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveAll({ circuitTournaments: updated });
      return updated;
    });
  };

  const approveCircuitTournament = (id: string) => {
    updateCircuitTournament(id, { status: "Sanctioned" });
  };

  // Notices
  const addNotice = (n: Omit<NoticeItem, "id">) => {
    const newNotice: NoticeItem = {
      ...n,
      id: `notice-${Date.now()}`,
    };
    setNotices((prev) => {
      const updated = [newNotice, ...prev];
      saveAll({ notices: updated });
      return updated;
    });
  };

  const updateNotice = (id: string, n: Partial<NoticeItem>) => {
    setNotices((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, ...n } : item));
      saveAll({ notices: updated });
      return updated;
    });
  };

  const deleteNotice = (id: string) => {
    setNotices((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveAll({ notices: updated });
      return updated;
    });
  };

  // Leadership
  const addLeadership = (l: Omit<LeadershipMember, "id">) => {
    const newLeader: LeadershipMember = {
      ...l,
      id: `leader-${Date.now()}`,
    };
    setLeadership((prev) => {
      const updated = [...prev, newLeader];
      saveAll({ leadership: updated });
      return updated;
    });
  };

  const updateLeadership = (id: string, l: Partial<LeadershipMember>) => {
    setLeadership((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, ...l } : item));
      saveAll({ leadership: updated });
      return updated;
    });
  };

  const deleteLeadership = (id: string) => {
    setLeadership((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveAll({ leadership: updated });
      return updated;
    });
  };

  // Resources
  const addResource = (r: Omit<ResourceItem, "id">) => {
    const newRes: ResourceItem = {
      ...r,
      id: `res-${Date.now()}`,
    };
    setResources((prev) => {
      const updated = [newRes, ...prev];
      saveAll({ resources: updated });
      return updated;
    });
  };

  const updateResource = (id: string, r: Partial<ResourceItem>) => {
    setResources((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, ...r } : item));
      saveAll({ resources: updated });
      return updated;
    });
  };

  const deleteResource = (id: string) => {
    setResources((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveAll({ resources: updated });
      return updated;
    });
  };

  // Registrations
  const refreshRegistrations = async () => {
    const data = await getRegistrations();
    setRegistrations(data);
  };

  const changeRegistrationStatus = async (id: string, status: RegistrationRecord["status"]) => {
    await updateSupabaseRegStatus(id, status);
    setRegistrations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
  };

  const deleteRegistration = (id: string) => {
    setRegistrations((prev) => prev.filter((r) => r.id !== id));
  };

  const resetToDefaults = () => {
    if (confirm("Reset all CMS content to original BDS defaults? This will erase custom additions.")) {
      localStorage.removeItem(STORAGE_KEY);
      setBrand(siteContent.brand);
      setContact(siteContent.contact);
      setSocials(siteContent.socials);
      setTournaments(siteContent.tournaments);
      setCircuitTournaments(siteContent.circuitTournaments);
      setNotices(siteContent.notices);
      setLeadership(siteContent.leadership);
      setResources(initialResources);
    }
  };

  return (
    <CMSContext.Provider
      value={{
        brand,
        contact,
        socials,
        tournaments,
        circuitTournaments,
        notices,
        leadership,
        resources,
        registrations,

        updateBrand,
        updateContact,
        updateSocials,

        addTournament,
        updateTournament,
        deleteTournament,

        addCircuitTournament,
        updateCircuitTournament,
        deleteCircuitTournament,
        approveCircuitTournament,

        addNotice,
        updateNotice,
        deleteNotice,

        addLeadership,
        updateLeadership,
        deleteLeadership,

        addResource,
        updateResource,
        deleteResource,

        refreshRegistrations,
        changeRegistrationStatus,
        deleteRegistration,

        resetToDefaults,
      }}
    >
      {children}
    </CMSContext.Provider>
  );
}

export function useCMS() {
  const context = useContext(CMSContext);
  if (!context) {
    throw new Error("useCMS must be used within a CMSProvider");
  }
  return context;
}
