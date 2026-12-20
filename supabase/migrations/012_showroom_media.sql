-- Public approved product demonstrations, separate from customer review media.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('showroom-media','showroom-media',true,4194304,ARRAY['image/jpeg','image/png','image/webp','video/mp4','application/pdf'])
ON CONFLICT(id) DO NOTHING;
