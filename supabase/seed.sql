-- ============================================================================
-- Champions of the Future Academy Program — Initial Seed Data
-- ============================================================================

INSERT INTO public.championship_series (
  slug, title, badge_text, kicker_text, subtitle_text, flag_image,
  currency, deposit_amount, grid_limit, show_payment_plan, registration_close_text,
  notice_title, notice_text, scope_text, license_types, fees_json, discount_rate,
  capacity_warning_class, is_active, show_in_top_bar, sort_order
) VALUES
(
  'international',
  'Champions of the Future Academy Program 2027',
  'NOW OPEN!',
  '2027 INTERNATIONAL SERIES',
  'SIGN UP EARLY TO SAVE YOUR PLACE',
  NULL,
  'EUR',
  1000,
  36,
  true,
  '31 January 2027 at 23:59 CET',
  '2027 International Series — Pre-Registration Rules',
  'Limited to 36 drivers per class (waitlist if full). Whole-series registration closes 31 January 2027 at 23:59 CET. Drivers entering all 5 rounds in advance receive a free standard COTFA Freem race suit. Non-refundable 1,000 EUR deposit is deducted from Round 5.',
  'Includes entry into the 5 rounds of the 2027 International Series, complete chassis, practice and race slick tyres, trolley, and awning space. First 3 rounds are invoiced after deposit; final 2 rounds are invoiced together.',
  '["Grade G", "Grade F", "Grade E", "National (Mini only)"]'::jsonb,
  '{"Mini 60":{"advance":19750,"round":20000,"label":"5-Round Season Package (Mini 60)"},"OK-N Junior":{"advance":24750,"round":25000,"label":"5-Round Season Package (OK-N Junior)"},"OK-N Senior":{"advance":24750,"round":25000,"label":"5-Round Season Package (OK-N Senior)"}}'::jsonb,
  0.00,
  '',
  true,
  true,
  1
),
(
  'british',
  'Champions of the Future Academy Program UK 2027',
  'NOW OPEN!',
  '2027 BRITISH SERIES',
  'SIGN UP EARLY TO SAVE YOUR PLACE',
  NULL,
  'GBP',
  1000,
  36,
  false,
  '31 January 2027 at 23:59 CET',
  '2027 British Series — Pre-Registration Rules',
  'Limited to 36 drivers per class (waitlist if full). Whole-series registration closes 31 January 2027 at 23:59 CET. Drivers entering all 3 UK events in advance receive a free standard COTFA Freem race suit. Non-refundable 1,000 GBP deposit is deducted from Round 3.',
  'Includes entry into the 3 rounds of the 2027 British Series, complete chassis, practice and race tyres, trolley, and awning space. Per-round cost: Mini 60 (2,900 GBP), OK-N Junior/Senior (3,400 GBP).',
  '["Grade G", "Grade F", "Grade E", "National License - Issued by Motorsport UK", "National License - Not issued by Motorsport UK"]'::jsonb,
  '{"Mini 60":{"advance":8700,"round":2900,"label":"3-Round UK Season (2,900 GBP / round)"},"OK-N Junior":{"advance":10200,"round":3400,"label":"3-Round UK Season (3,400 GBP / round)"},"OK-N Senior":{"advance":10200,"round":3400,"label":"3-Round UK Season (3,400 GBP / round)"}}'::jsonb,
  0.00,
  '',
  true,
  true,
  2
),
(
  'macau',
  'Champions of the Future Academy Program Macau 2027',
  'NOW OPEN!',
  '15–17 January 2027',
  'MACAU COLOANE KARTING CIRCUIT',
  'assets/images/Flag_of_Macau.svg-300x200.png',
  'EUR',
  0,
  24,
  false,
  '1 December 2026 at 13:00 CET',
  'Macau Coloane 2027 — Grid Capacity & Invoice Notice',
  '24 places available per class. Entries are confirmed upon receipt of invoice payment within 3 days of issue. If a class reaches capacity, new applicants are placed on the priority waiting list and contacted immediately.',
  'Payment covers the official Macau event entry fee and includes complete chassis, 3 sets of slick tyres, trolley, and awning space per sporting regulations.',
  '["Grade G", "Grade F", "Grade E", "National"]'::jsonb,
  '{"Mini 60":{"advance":3500,"round":3500,"label":"Macau Event Entry & Material Package"},"OK-N Junior":{"advance":4200,"round":4200,"label":"Macau Event Entry & Material Package"},"OK-N Senior":{"advance":4200,"round":4200,"label":"Macau Event Entry & Material Package"}}'::jsonb,
  0.00,
  'Mini 60',
  true,
  true,
  3
),
(
  'dyd',
  'F1 Academy Discover Your Drive Selection 2027',
  'SELECTION',
  'DISCOVER YOUR DRIVE',
  '30% Entry Discount Selection Pathway',
  NULL,
  'EUR',
  1000,
  36,
  true,
  '7 January 2027',
  'Discover Your Drive — 30% Entry Discount Pathway',
  '3 selected drivers per category receive a 30% discount on entry fees and official representation support, with senior standouts eligible for an F1 Academy test opportunity.',
  'Includes full Academy race weekend package (chassis, daily engine lottery, tyres, fuel, awning space, trolley, and Formula Medicine workshops) with 30% selection discount applied upon confirmation.',
  '["Grade G", "Grade F", "Grade E", "National (Mini only)"]'::jsonb,
  '{"Mini 60":{"advance":19750,"round":20000,"label":"Season Package before 30% DYD Discount"},"OK-N Junior":{"advance":24750,"round":25000,"label":"Season Package before 30% DYD Discount"},"OK-N Senior":{"advance":24750,"round":25000,"label":"Season Package before 30% DYD Discount"}}'::jsonb,
  0.30,
  '',
  true,
  false,
  4
)
ON CONFLICT (slug) DO NOTHING;

-- Seed Race Rounds (only if empty)
INSERT INTO public.race_rounds (series_slug, round_number, tag_label, circuit_name, country, event_dates, description, classes_label, status, sort_order)
SELECT v.series_slug, v.round_number, v.tag_label, v.circuit_name, v.country, v.event_dates, v.description, v.classes_label, v.status, v.sort_order
FROM (VALUES
  ('international', 1, 'Round 1 • Portugal', 'Portimão International Circuit', 'Portugal', 'Spring 2027', 'Opening European round alongside GT & Formula Regional single-seater support paddocks.', 'Mini 60 • OK-N Jr • OK-N Sr', 'upcoming', 1),
  ('international', 2, 'Round 2 • Spain', 'Aspar Karting Circuit', 'Spain', 'Summer 2027', '1,647-metre technical layout testing racecraft, qualifying pace, and tyre management.', 'Mini 60 • OK-N Jr • OK-N Sr', 'upcoming', 2),
  ('international', 3, 'Round 3 • Italy', 'Franciacorta Karting Track', 'Italy', 'Autumn 2027', 'Classic Italian championship round featuring double Finals and live global coverage.', 'Mini 60 • OK-N Jr • OK-N Sr', 'upcoming', 3),
  ('british', 1, 'UK Round', 'PF International', 'United Kingdom', '2027 Season', 'Fast flowing national circuit delivering high-speed slipstream racing across all classes.', 'Thu Setup • Fri Practice • Sat/Sun Finals', 'upcoming', 4),
  ('british', 2, 'UK Finale', 'Whilton Mill Kart Circuit', 'United Kingdom', '2027 Season', 'Where Norris, Slater, and Russell honed their skills—decisive UK Championship showdown.', 'Awards: UK Titles & Macau Ticket', 'upcoming', 5)
) AS v(series_slug, round_number, tag_label, circuit_name, country, event_dates, description, classes_label, status, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.race_rounds);

-- Seed Race Results (only if empty)
INSERT INTO public.race_results (class_slug, class_label, position, driver_name, round_event, saturday_result, sunday_result, points, sort_order)
SELECT v.class_slug, v.class_label, v.position, v.driver_name, v.round_event, v.saturday_result, v.sunday_result, v.points, v.sort_order
FROM (VALUES
  ('okn-senior', 'OK-N Senior', 1, 'Michał Zając', 'Round 5 — Franciacorta', 'P1 Winner', 'P4 (Title Clinched)', 210, 1),
  ('okn-senior', 'OK-N Senior', 2, 'Veer Chopra', 'Round 5 — Franciacorta', 'Finalist', 'P1 Winner', 194, 2),
  ('okn-senior', 'OK-N Senior', 3, 'Ina Karine Rostad', 'Round 5 — Franciacorta', 'P2 Podium', 'P2 Podium', 182, 3),
  ('okn-senior', 'OK-N Senior', 4, 'Angelina Simons Torres', 'Round 5 — Franciacorta', 'P3 Podium', 'Finalist', 165, 4),
  ('okn-senior', 'OK-N Senior', 5, 'Jose Schirmer', 'Round 5 — Franciacorta', 'Finalist', 'P3 Podium', 158, 5),
  ('okn-junior', 'OK-N Junior', 1, 'Zoltan Coigny', 'Round 5 — Franciacorta', 'Finalist', 'P11 (Title Clinched)', 205, 6),
  ('okn-junior', 'OK-N Junior', 2, 'Jamie Ehrat', 'Round 5 — Franciacorta', 'P1 Winner', 'Finalist', 190, 7),
  ('okn-junior', 'OK-N Junior', 3, 'Devin Titz', 'Round 5 — Franciacorta', 'Finalist', 'P1 Winner', 184, 8),
  ('okn-junior', 'OK-N Junior', 4, 'Julia Angelard', 'Round 5 — Franciacorta', 'P2 Podium', 'Finalist', 171, 9),
  ('okn-junior', 'OK-N Junior', 5, 'Albert Poulsen', 'Round 5 — Franciacorta', 'Finalist', 'P2 Podium', 164, 10),
  ('mini-60', 'Mini 60', 1, 'Mayson Hibbert', 'Round 5 — Franciacorta', 'P1 Sweep', 'Finalist', 215, 11),
  ('mini-60', 'Mini 60', 2, 'Ghazi Almekdad', 'Round 5 — Franciacorta', 'P3 Podium', 'P1 Winner (+0.005s)', 198, 12),
  ('mini-60', 'Mini 60', 3, 'David Sheetov', 'Round 5 — Franciacorta', 'Finalist', 'P2 Podium', 186, 13),
  ('mini-60', 'Mini 60', 4, 'Ilyas Sami', 'Round 5 — Franciacorta', 'P2 Podium', 'P3 Podium', 176, 14)
) AS v(class_slug, class_label, position, driver_name, round_event, saturday_result, sunday_result, points, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.race_results);

-- Seed News Articles
INSERT INTO public.news_articles (slug, title, category, published_date, image_path, excerpt, full_body, cta_href, cta_label, sort_order) VALUES
('ehrat-breaks-through-franciacorta', 'Ehrat breaks through, Hibbert sweeps Saturday and Zając holds firm at Franciacorta', 'Race Report', '14 November 2026', 'assets/images/COTFA-FRANCIACORTA-05247-768x512.jpg', 'After a wet Friday, the track dried for the opening race day of the Champions of the Future Academy season finale in Italy.', 'After a wet Friday, the track dried for the opening race day of the Champions of the Future Academy Program at Franciacorta. Jamie Ehrat broke through for a maiden OK-N Junior Final victory alongside Julia Angelard and Sofia Rudenko on the podium, Mayson Hibbert swept Saturday in Mini 60, and Michał Zając held firm to win in OK-N Senior.', 'results.html', 'View Championship Results →', 1),
('franciacorta-seasons-last-dance', 'Franciacorta: This Season’s Last Dance', 'Round 5 Preview', '11 November 2026', 'assets/images/hqdefault.jpg', 'The Champions of the Future Academy Program concludes its 2026 International Series season at the iconic Italian circuit.', 'The Champions of the Future Academy Program concludes its 2026 International Series season at Franciacorta. Championship titles across Mini 60, OK-N Junior, and OK-N Senior are decided over two days of qualifying, heats, and Finals with global broadcast coverage.', 'series.html#international', 'Explore International Series →', 2),
('nine-race-meetings-2027', 'Nine race meetings. Three ways to get on the grid in 2027.', '2027 Calendar', '10 November 2026', 'assets/images/COTFAcademy_calendar_2027_sliderweb-scaled.jpg', 'Start the year in Macau and race at Portimão alongside GT cars and Formula Regional single-seaters in an expanded 2027 schedule.', 'Start the year in Macau and race at Portimão while GT cars and Formula Regional single-seaters take to the main circuit. With nine race meetings spanning the International Series, British Championship, and the Macau opener, drivers have three clear pathways onto the 2027 grid.', 'register.html', 'Sign Up for 2027 →', 3),
('harrison-whitticombe-uk-series', 'From the UK Series to the World Stage: Harrison Whitticombe’s Shot at the Title', 'Driver Spotlight', '5 November 2026', 'assets/images/85c9e4f0-986f-6ac5-c306-e50892393833-768x576.jpg', 'Winning the UK Series opened the door to international title contention on the global karting stage.', 'Harrison Whitticombe''s victory in the Champions of the Future Academy UK Series earned him a direct launchpad onto the world stage—demonstrating how our regional Arrive and Drive format feeds straight into international championship contention.', 'series.html#british', 'Explore British Championship →', 4),
('macau-2027-entries-open', 'Macau 2027 entries are now open', 'Macau 2027', '19 October 2026', 'assets/images/alforsanlastday24podiumlunaOK_15-Arnau-Vinals-1024x683.jpg', 'Swap the European winter for competitive racing in Asia as entries officially open for Macau Coloane in January 2027.', 'Swap the European winter for racing in Asia. Entries for the Champions of the Future Academy Program event at Macau Coloane Karting Circuit (15–17 January 2027) are officially open for Mini 60, OK-N Junior, and OK-N Senior.', 'register.html?series=macau', 'Register for Macau 2027 →', 5),
('aspar-sunday-victories', 'Nocom, Hibbert and Verger-Morell close Aspar with Sunday victories', 'Race Report', '7 September 2026', 'assets/images/RBAV_240330_COTFA-CREMONA_0853-scaled-1-1024x683.png', 'Sunday brought decisive overtakes and intense battles to conclude the demanding Spanish race weekend at Aspar.', 'Saturday had left Aspar with unfinished business. On Sunday, Axel Nocom, Mayson Hibbert, and Verger-Morell rose to the challenge across the three categories to close out the Spanish round with memorable victories.', 'results.html', 'View Standings & Results →', 6),
('aspar-saturday-victories', 'Hibbert sweeps Aspar as Jain and Chopra claim dramatic Saturday victories', 'Race Report', '5 September 2026', 'assets/images/hqdefault(1).jpg', 'The unfamiliar 1,647-metre circuit delivered relentless wheel-to-wheel racing throughout Saturday’s heats and Finals.', 'The unfamiliar 1,647-metre Aspar circuit provided the exact test expected of it. Mayson Hibbert dominated Mini 60 while Mitansh Jain and Veer Chopra claimed dramatic Saturday Final victories.', 'results.html', 'View Standings & Results →', 7),
('aspar-spain-preview', 'Uncharted terrain, unchanged pressure: Academy heads back to Spain', 'Race Preview', '4 September 2026', 'assets/images/COTFA-ASPAR-09573-768x1152.jpg', 'The field of Mini 60, OK-N Junior and OK-N Senior drivers arrives at Aspar with championship points on the line.', 'Uncharted Aspar tests every driver as the international field of Mini 60, OK-N Junior, and OK-N Senior racers adapts rapidly to a brand-new circuit layout under equal Arrive and Drive machinery.', 'series.html#international', 'View International Schedule →', 8),
('whilton-mill-title-fight', 'Whilton Mill: Where the First Title Fight Concludes', 'UK Series', '21 August 2026', 'assets/images/COTFA-UK-WHILTON-MILL-08648-scaled-e1787320653762-768x535.jpg', 'Titles, a Macau ticket, an F4 test and World Championship entries are on the line at the COTFA UK finale.', 'Championship titles, a Macau ticket, an F4 test, and World Championship entries are all on the line as the inaugural Champions of the Future Academy UK season concludes at Whilton Mill.', 'series.html#british', 'View British Series →', 9),
('closing-first-chapter-whilton-mill', 'Closing the first chapter at Whilton Mill', 'UK Series', '5 August 2026', 'assets/images/DJI_0242-copy-768x432.jpg', 'Where Norris, Slater and Russell cut their teeth—Whilton Mill hosts the decisive UK Championship finale.', 'Where Lando Norris, Freddie Slater, and George Russell cut their teeth—Whilton Mill hosts the Champions of the Future Academy UK Championship as future stars battle for season honours.', 'register.html?series=british', 'Sign Up for British Series →', 10)
ON CONFLICT (slug) DO NOTHING;

-- Seed Video Highlights
INSERT INTO public.video_highlights (youtube_id, class_tag, title, summary, thumbnail_path, sort_order)
SELECT v.youtube_id, v.class_tag, v.title, v.summary, v.thumbnail_path, v.sort_order
FROM (VALUES
  ('6b5czKeEiAg', 'OK-N Senior', 'Round 5 Highlights — Franciacorta', 'Zając & Chopra take Final wins as the 2026 International Series title is decided.', 'assets/images/hqdefault.jpg', 1),
  ('HZipXjO-7TA', 'Mini 60', 'Round 5 Highlights — Franciacorta', 'Hibbert sweeps Saturday before a 0.005s photo finish decides Sunday’s Final.', 'assets/images/hqdefault(1).jpg', 2),
  ('TWg7oyMQ6nc', 'OK-N Junior', 'Round 5 Highlights — Franciacorta', 'Ehrat & Titz surge from eighth on the grid as Coigny seals the championship.', 'assets/images/hqdefault(2).jpg', 3)
) AS v(youtube_id, class_tag, title, summary, thumbnail_path, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.video_highlights);

-- Seed FAQ Items
INSERT INTO public.faq_items (question, intro_text, bullets, features, sort_order)
SELECT v.question, v.intro_text, v.bullets::jsonb, v.features::jsonb, v.sort_order
FROM (VALUES
  (
    'Why race COTFA?',
    'The Champions of the Future Academy Program is designed to offer young drivers a world-class racing experience with a strong focus on development, exposure, and affordability:',
    '[]',
    '[{"title":"Elite Competition","text":"Compete against top young talents from across the globe in a highly professional environment using CIK-FIA homologated material."},{"title":"International Exposure","text":"Race at renowned circuits and gain visibility in front of sponsors and talent scouts from higher motorsport categories."},{"title":"Cost-Controlled & Affordable","text":"Structured with strict cost controls to ensure fair competition and keep participation costs accessible compared to other international series."},{"title":"Career Development","text":"A proven pathway to higher levels of motorsport, including OK/OKJ, FIA Karting, and Formula 4."},{"title":"Education & Growth","text":"Drivers receive lessons from Formula Medicine and media professionalism workshops vital for a modern motorsport career."},{"title":"Top-Level Equipment","text":"Access to competitive, well-maintained karts, engines, and onsite technical support ensuring a level playing field."},{"title":"Networking & Support","text":"Build lasting connections with teams, coaches, and industry professionals supporting your progression up the ranks."}]',
    1
  ),
  (
    'What’s the weekend format?',
    '',
    '["Thursday: Collection of material","Friday: Free practice all day","Saturday: Free practice, time qualifying, 2 heats, and a Final","Sunday: Free practice, time qualifying, 2 heats, and a Final"]',
    '[]',
    2
  ),
  (
    'F1 Academy Discover Your Drive selection process',
    '',
    '["Talented drivers with karting experience can apply directly via our Sign Up Portal to represent Discover Your Drive.","3 drivers in each class are selected to receive a 30% discount on entry fees.","To be eligible for the selection process, drivers must sign up before the official entry cut-off deadline.","Drivers not selected in a given cycle can still compete in the Academy Program, develop their skills, and apply again the following season."]',
    '[]',
    3
  ),
  (
    'What is the material used?',
    'The elected chassis and engine suppliers are Parolin powered by TM Kart Engines for the Mini 60 class, and Kart Republic powered by IAME for the OK-N Junior and OK-N Senior classes.',
    '[]',
    '[]',
    4
  ),
  (
    'How do we ensure fair play?',
    'Ensuring equal material and fairness is the highest priority of the series. After each day, all engines are returned to the manufacturer to be checked and redistributed via an official lottery. Manufacturer technicians remain onsite throughout every race weekend to provide technical support.',
    '[]',
    '[]',
    5
  ),
  (
    'What’s included in the package?',
    'Drivers signed up for the season receive a race suit, kart, awning space, trolley and work bench, tyres, and fuel. Each driver provides their own mechanic and personal tools, while shared workshop equipment such as drills and flat benches are available onsite.',
    '[]',
    '[]',
    6
  )
) AS v(question, intro_text, bullets, features, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.faq_items);

-- Seed Gallery Photos (All 45 Al Forsan items)
INSERT INTO public.gallery_photos (album_name, category, title, caption, thumb_path, full_path, sort_order)
SELECT 'Al Forsan 2024', v.category, v.title, v.caption, v.thumb_path, v.full_path, v.sort_order
FROM (VALUES
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5866-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5866-300x200.jpg', 1),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_10-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_10-Arnau-Vinals-300x200.jpg', 2),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_23-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_23-Arnau-Vinals-300x200.jpg', 3),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_12-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_12-Arnau-Vinals-300x200.jpg', 4),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5902-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5902-300x200.jpg', 5),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_35-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_35-Arnau-Vinals-300x200.jpg', 6),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_15-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_15-Arnau-Vinals-300x200.jpg', 7),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5242-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5242-300x200.jpg', 8),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_29-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_29-Arnau-Vinals-300x200.jpg', 9),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_36-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_36-Arnau-Vinals-300x200.jpg', 10),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_14-Arnau-Vinals-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_14-Arnau-Vinals-300x200.jpg', 11),
  ('action', 'Wednesday Practice — Al Forsan', 'Al Forsan International Sports Resort • Photo by Arnau Viñals', 'assets/images/2024CotFAAlForsan_WedP_40-Arnau-Vinals-300x200.jpg', 'assets/images/2024CotFAAlForsan_WedP_40-Arnau-Vinals-300x200.jpg', 12),
  ('action', 'Tuesday Session — Al Forsan', 'Al Forsan Tuesday Practice • Photo by Arnau Viñals', 'assets/images/2024CotFAtuesday_742-ARNAU-VINALS-300x200.jpg', 'assets/images/2024CotFAtuesday_742-ARNAU-VINALS-300x200.jpg', 13),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_2-Arnau-Vinals-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_2-Arnau-Vinals-300x200.jpg', 14),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_3-Arnau-Vinals-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_3-Arnau-Vinals-300x200.jpg', 15),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_5-Arnau-Vinals-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_5-Arnau-Vinals-300x200.jpg', 16),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_12-Arnau-Vinals-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_12-Arnau-Vinals-300x200.jpg', 17),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_15-Arnau-Vinals-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_15-Arnau-Vinals-1024x683.jpg', 18),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_228-ARNAU-VINALS-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_228-ARNAU-VINALS-300x200.jpg', 19),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_305-ARNAU-VINALS-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_305-ARNAU-VINALS-300x200.jpg', 20),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_964-ARNAU-VINALS-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_964-ARNAU-VINALS-300x200.jpg', 21),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_1097-ARNAU-VINALS-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_1097-ARNAU-VINALS-300x200.jpg', 22),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5640-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5640-300x200.jpg', 23),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_1183-ARNAU-VINALS-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_1183-ARNAU-VINALS-300x200.jpg', 24),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_1699-ARNAU-VINALS-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_1699-ARNAU-VINALS-300x200.jpg', 25),
  ('podium', 'Final Day Podium — Al Forsan', 'Al Forsan Final Day Podium • Photo by Arnau Viñals', 'assets/images/alforsanlastday24podiumlunaOK_1834-Arnau-Vinals-300x200.jpg', 'assets/images/alforsanlastday24podiumlunaOK_1834-Arnau-Vinals-300x200.jpg', 26),
  ('podium', 'Tuesday Podium — Al Forsan', 'Al Forsan Tuesday Podium • Photo by Arnau Viñals', 'assets/images/podiumsTuesdaycofta_17-Arnau-Vinals-300x200.jpg', 'assets/images/podiumsTuesdaycofta_17-Arnau-Vinals-300x200.jpg', 27),
  ('podium', 'Tuesday Podium — Al Forsan', 'Al Forsan Tuesday Podium • Photo by Arnau Viñals', 'assets/images/podiumsTuesdaycofta_18-Arnau-Vinals-1-300x200.jpg', 'assets/images/podiumsTuesdaycofta_18-Arnau-Vinals-1-300x200.jpg', 28),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5262-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5262-300x200.jpg', 29),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5277-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5277-300x200.jpg', 30),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5291-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5291-300x200.jpg', 31),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5309-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5309-300x200.jpg', 32),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5347-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5347-300x200.jpg', 33),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5365-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5365-300x200.jpg', 34),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5380-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5380-300x200.jpg', 35),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5417-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5417-300x200.jpg', 36),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5446-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5446-300x200.jpg', 37),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5604-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5604-300x200.jpg', 38),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5755-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5755-300x200.jpg', 39),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5766-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5766-300x200.jpg', 40),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5837-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5837-300x200.jpg', 41),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5847-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5847-300x200.jpg', 42),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5928-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_5928-300x200.jpg', 43),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_6037-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_6037-300x200.jpg', 44),
  ('action', 'Champions of the Future Academy — Abu Dhabi', 'Al Forsan, Abu Dhabi, 4 December 2024 • © Alexandros Vernardis / The RaceBox', 'assets/images/RBAV_241204_COTFA_ALFORSAN_6080-300x200.jpg', 'assets/images/RBAV_241204_COTFA_ALFORSAN_6080-300x200.jpg', 45)
) AS v(category, title, caption, thumb_path, full_path, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.gallery_photos);

-- Seed Site Settings
INSERT INTO public.site_settings (setting_key, setting_value, description) VALUES
  ('utility_banner_text', '2027 International, British & Macau Entries Now Open', 'Top utility bar announcement text'),
  ('live_timing_status', 'Pre-Season Standby', 'Current Live Timing banner badge/status'),
  ('live_timing_message', 'Session status: Pre-Season Standby — Macau Opener begins 15–17 January 2027 (09:00 Local Time).', 'Live Timing status message on results.html'),
  ('contact_phone', '+41 78 671 71 35', 'Official paddock WhatsApp & telephone number'),
  ('contact_email', 'info@championskartingacademy.com', 'Official championship desk email'),
  ('broadcast_text', 'Each race weekend is broadcast live worldwide via global motorsport platform Motorsport.tv, followed by an official TV highlight package produced and distributed after every round.', 'Media Coverage description on index.html')
ON CONFLICT (setting_key) DO NOTHING;

