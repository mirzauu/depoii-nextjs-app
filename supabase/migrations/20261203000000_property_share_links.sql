-- Public shareable property links created and revoked exclusively by super admins,
-- with visitor and open-count tracking.

create table if not exists app.property_share_links (
  id text primary key,
  token text not null unique,
  parcel_id text not null,
  property_address text not null default '',
  property_city text not null default '',
  label text not null default '',
  created_by text not null,
  created_at text not null,
  is_active boolean not null default true,
  revoked_at text null,
  revoked_by text null,
  open_count integer not null default 0,
  unique_visitor_count integer not null default 0,
  last_opened_at text null
);

create index if not exists property_share_links_parcel_idx
  on app.property_share_links (parcel_id, created_at desc);

create index if not exists property_share_links_token_idx
  on app.property_share_links (token);

create table if not exists app.property_share_views (
  id bigserial primary key,
  share_link_id text not null references app.property_share_links(id) on delete cascade,
  visitor_hash text not null,
  user_agent text not null default '',
  opened_at text not null
);

create index if not exists property_share_views_link_visitor_idx
  on app.property_share_views (share_link_id, visitor_hash);

create index if not exists property_share_views_link_time_idx
  on app.property_share_views (share_link_id, opened_at desc);
