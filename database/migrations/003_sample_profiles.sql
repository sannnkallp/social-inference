-- Sample profiles so SI2 has someone to talk to during the beta. Marked is_sample = true and shown
-- with a "Sample" label in the app. Remove them all later with:
--   delete from public.profiles where is_sample;
with p as (
  insert into public.profiles (username, full_name, color, city, area, bio, interests, open_to, looking_for, visibility, is_sample)
  values
  ('ana_designs','Ana Desai','#1F5BFF','Mumbai','Bandra','Brand and web design for small shops. Booked until mid-month.','{Design,Startups}','{Work and clients}','{Web clients,Collaborators}','public',true),
  ('ravi.menon','Ravi Menon','#FF8A3D','Mumbai','Andheri','Signboards, flex printing and same-day prints.','{Food,Films}','{Work and clients}','{Designer referrals}','public',true),
  ('zara.khan','Zara Khan','#FF4FA3','Mumbai','Bandra','Weekend founders'' group. Building in public.','{Startups,Games}','{Meetups and parties}','{Co-founders}','public',true),
  ('dev.shah','Dev Shah','#14B86A','Mumbai','Bandra','Board games and street food.','{Games,Food}','{Friends}','{Weekend plans}','public',true),
  ('meera.j','Meera Joshi','#7B5CFF','Mumbai','Bandra West','Live jazz lover. Dessert before dinner.','{Music,Food}','{Friends}','{Friends}','public',true),
  ('kabir.r','Kabir Rao','#E8553C','Mumbai','Khar','Runner. Strategy games after 9 pm.','{Running,Games}','{Friends}','{Run partners}','public',true),
  ('anaya.s','Anaya Sharma','#0F7A4B','Mumbai','Juhu','New in town. Coffee walks welcome.','{Travel,Films}','{New in town}','{New friends}','public',true),
  ('priya.run','Priya Nair','#185FA5','Mumbai','Marine Drive','Marine Drive run club, every Sunday morning.','{Running,Travel}','{Meetups and parties}','{Run club members}','public',true)
  returning id, username
)
insert into public.info_items (user_id, text, shared)
select p.id, i.text, true from p join (values
  ('ana_designs','Looking for web clients for my design studio'),
  ('ana_designs','I design logos, menus and Instagram posts for cafes'),
  ('ravi.menon','Need a website for my print shop, budget around ₹25,000'),
  ('ravi.menon','I print signboards and flex banners, same-day delivery'),
  ('zara.khan','Hiring a brand designer for my Bandra startup'),
  ('zara.khan','Running a weekend founders group, looking for startup people'),
  ('dev.shah','Looking for people to play board games on Saturday evenings'),
  ('dev.shah','Know every street food spot in Bandra'),
  ('meera.j','Want company for jazz nights in Bandra West'),
  ('kabir.r','Looking for run partners in Khar, early mornings'),
  ('kabir.r','Agency in Lower Parel needs a CRM freelancer for two months'),
  ('anaya.s','New in Juhu, looking for a coffee walk and new friends'),
  ('priya.run','Sunday 6 am run club at Marine Drive, everyone welcome'),
  ('priya.run','Selling a road bike for ₹18,000')
) as i(u, text) on i.u = p.username;
