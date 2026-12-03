-- Optional current roof condition image uploaded by admin when creating a property share link.
alter table app.property_share_links add column if not exists has_roof_image boolean not null default false;
alter table app.property_share_links add column if not exists roof_image_content_type text null;
alter table app.property_share_links add column if not exists roof_image_r2_key text null;
alter table app.property_share_links add column if not exists roof_image_data bytea null;
