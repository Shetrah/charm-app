-- Bootstrap a configurable agreement so the application flow has an explicit
-- version to accept. Administrators can publish later versions in the admin UI.
INSERT INTO public.pickup_point_agreements(title,version,content,effective_date,status,published_at)
SELECT 'Charm Pick-Up Point Operating Agreement','1.0',
  'By operating a Charm Pick-Up Point, you agree to receive and safeguard dispatched products, acknowledge actual quantities received, keep accurate station records, verify customer collections, report discrepancies or damage promptly, protect customer information, and follow Charm instructions. Charm may suspend or terminate station access where these responsibilities are not met.',CURRENT_DATE,'published',now()
WHERE NOT EXISTS (SELECT 1 FROM public.pickup_point_agreements WHERE status='published');
