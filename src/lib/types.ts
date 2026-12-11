export type Role = "admin" | "member" | "pending" | "disabled";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  slug: string | null;
  title: string | null;
  company: string | null;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  linkedin: string | null;
  location: string | null;
  bio: string | null;
  avatar_path: string | null;
  card_accent: string | null;
  card_published: boolean;
  created_at: string;
}

export interface EventRow {
  id: string;
  name: string;
  venue: string | null;
  city: string | null;
  starts_on: string | null;
  ends_on: string | null;
  created_at: string;
}

export type ContactSource = "manual" | "scan" | "email" | "card_exchange" | "import";

export interface Contact {
  id: string;
  owner_id: string | null;
  first_name: string | null;
  last_name: string | null;
  title: string | null;
  company: string | null;
  emails: string[];
  phones: string[];
  website: string | null;
  linkedin: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  lat: number | null;
  lng: number | null;
  about: string | null;
  tags: string[];
  source: ContactSource;
  event_id: string | null;
  met_at: string | null;
  met_lat: number | null;
  met_lng: number | null;
  card_front_path: string | null;
  card_back_path: string | null;
  next_step: string | null;
  next_step_due: string | null;
  last_contacted_at: string | null;
  needs_review: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type InteractionType = "note" | "met" | "call" | "email" | "meeting" | "whatsapp";

export interface Interaction {
  id: string;
  contact_id: string;
  author_id: string | null;
  type: InteractionType;
  occurred_at: string;
  summary: string;
  body: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  contact_id: string | null;
  title: string;
  kind: "follow_up" | "to_send";
  due_on: string | null;
  done_at: string | null;
  assignee_id: string | null;
  created_at: string;
}

/** Fields the AI extracts from a business card. */
export interface CardFields {
  first_name: string;
  last_name: string;
  title: string;
  company: string;
  emails: string[];
  phones: string[];
  website: string;
  linkedin: string;
  address: string;
  city: string;
  country: string;
  about: string;
}
