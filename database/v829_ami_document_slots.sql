-- Add new official technical reference slots; existing versions and privacy are unchanged.
alter table public.ami_reference_versions_v812
 drop constraint ami_reference_versions_v812_doc_key_check,
 add constraint ami_reference_versions_v812_doc_key_check check
 (doc_key in ('reglement','mt1','mt2','mt3','mt4','mt5','charte','passerelles','formation')
 or doc_key ~ '^course_(instructeur|certifiant|traceur|educateur)_[0-9a-f]{32}$');
