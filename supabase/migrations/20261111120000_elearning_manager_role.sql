alter table crm_thay_vinh.elearning_profiles drop constraint elearning_profiles_role_check;
alter table crm_thay_vinh.elearning_profiles add constraint elearning_profiles_role_check check (role in ('admin','manager','student'));
