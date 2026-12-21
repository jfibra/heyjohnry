-- Long-form case study text for the 10 live projects (the "Case Study"
-- block on /projects/[slug]), from src/data/caseStudyBodies.ts. Fills
-- projects.case_study only where it is still empty, so text edited in
-- Studio is never overwritten. The site already shows this text while the
-- column is empty; this copies it into Studio so it can be edited there.
-- TODO-JOHNRY notes are HTML comments: they show in Studio and never render
-- on the site.

update public.projects
   set case_study = $case$### Who the site is for

OC Hospital Beds rents hospital beds and home care equipment across Southern California. The site is written for families, caregivers and care coordinators who need to set up a room at home for someone, and who want to understand the options quickly and talk to a person.

### How the site is organized

The homepage explains the service in three steps: tell the team what you need, they deliver and set up the equipment, and support stays available afterwards. The equipment is grouped the way people shop for it: complete care bundles, medical mattresses and bed accessories. The Comfio Home Care Bundle and the Professional Care Bundle each have their own page, as do the dual-layer mattress and the overbed table, so a caregiver can see what's included before getting in touch.

Every product page follows the same pattern: photos, the monthly rental price with the delivery and pickup costs, specifications such as the bed size and maximum weight, a list of what's included, and buttons to request a quote or call. Other equipment is listed underneath, and each page ends with a prompt for questions about that product. A slim bar at the top of every page repeats the delivery terms, the office hours and the 24/7 emergency support line.

The phone number and an email link sit in the header on every page, because many people arranging medical equipment would rather call than fill in a form. A short "Why families choose OCHospitalBeds" section covers delivery, setup and pickup, sanitizing, round-the-clock support and how long the company has served the area, followed by customer reviews.

### Search and structured data

Searches for this service usually include a place, such as a county or city name. The site describes the business to search engines as a MedicalBusiness in structured data, listing the five counties it serves (Orange, Los Angeles, San Diego, Riverside and San Bernardino), its opening hours, its contact points and an offer catalog of the bundles and products. The visible text names the same counties, so people and search engines read the same service area.

### Built with

The site is built with Next.js, TypeScript and Tailwind CSS and hosted on Vercel. Each product has its own address and page title, which keeps the catalog easy to share and easy for search engines to list on its own.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'oc-hospital-beds'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### What the store sells

Peptide Punch is an online store for research peptides. Its catalog includes compounds such as BPC-157, GHK-Cu, Glow 70, Klow 80, MOTS-c and NAD+, and the homepage groups them into four research areas: recovery and tissue, performance and energy, longevity and vitality, and nootropic and neuro.

### How the storefront works

Shoppers can start from a research area or go straight to the full catalog, which has its own page, and every compound has a product page with its details. The dark, high-contrast design keeps product names and purity information easy to scan on a phone as well as a desktop. A "Why laboratories rely on Peptide Punch" section sums up the store's lab testing, certificates of analysis and temperature-controlled shipping, and visitors can subscribe to alerts about batch releases and lot availability.

Each product page carries the documents a lab asks for, a certificate of analysis and a material safety data sheet, both downloadable, next to the purity figure, the form the compound ships in and a cold-shipping badge. Related compounds are suggested underneath, so a buyer can build an order without going back to the catalog.

### Resellers

Peptide Punch also sells through resellers, so the site has a second audience. A dedicated resellers page explains the program, a registration page signs new partners up, and the homepage gives distribution its own section with a preview of the partner dashboard. Keeping the reseller journey on separate pages means retail shoppers aren't distracted by it, while partners have a clear place to start.

### Site structure

The navigation is short on purpose: Peptides, About, Resellers and Contact. Account links live in the footer for returning customers. Each product, the catalog, the reseller pages, About and Contact have their own address, which keeps the site simple to navigate and lets search engines list each compound separately.

### Built with

The store is built with Next.js, TypeScript and Tailwind CSS and hosted on Vercel, with client-side filtering so the catalog responds instantly as shoppers narrow it down.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'peptide-punch'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### The business

Chiloquin Lawn Care & Fire Abatement works across Klamath County, Oregon, and its work runs from mowing and edging to clearing brush and fuel around homes before fire season. It received the Oregon Department of Forestry Award of Merit, which the site features prominently because it tells property owners the fire work has been recognized by the state's own forestry agency.

### One site for two kinds of customer

The hard part was serving two different visitors: homeowners who want a tidy lawn, and landowners who need defensible space cleared with heavy equipment. The homepage leads with the three main services, fire abatement, lot clearing and lawn care, then gives each its own section with a clear next step.

Behind that, the site has a separate page for each service: fire abatement, defensible space clearing, brush mulching and fuels reduction, pine needle and forest litter abatement, lot clearing, precision lawn mowing, turf edging and weed management, seasonal property cleanups and snow blowing. A visitor searching for one specific job lands on a page about exactly that job.

Each service page lists the towns covered, the season the work is done in and exactly what's included. The defensible space page, for example, sets out perimeter work in three zones, mastication of bitterbrush and manzanita, and pruning of low limbs, then shows photos from finished jobs and invites the owner to schedule a property evaluation.

### Showing the equipment

For land clearing, the equipment is part of the sales pitch. The site lists the fleet by name, a John Deere 325G skid steer and 17P and 50P excavators alongside a commercial turf fleet, and a "Real work across Klamath County" section shows defensible space, lot clearing and lawn projects. The same machines can be rented through the company's sister site for equipment rentals, which the header links to.

### Getting in touch

The phone number is in the header, and there are separate pages to request a free quote and to book a service, plus a customer portal link for existing clients. The structured data names Chiloquin, Fort Klamath, the Klamath Agency area and Klamath County, so search engines can match the business to local searches.

### Built with

Next.js and Tailwind CSS, hosted on Vercel.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'chiloquin-lawn-care'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### The business

Chiloquin Equipment Rentals rents John Deere machines to contractors and landowners in Klamath County, Oregon, and delivers them to the job site. It's the sister company of Chiloquin Lawn Care & Fire Abatement, and the two sites link to each other.

### Built around three machines

The fleet is small and specific: a John Deere 325G compact track loader, a 50P compact excavator and a 17P mini excavator. Instead of a generic catalog, each machine has its own page, so someone searching for a mini excavator rental lands on the right machine, and the homepage shows all three together.

Each machine page lists what comes with the rental, the factory specifications, the optional attachments, how many units are in the fleet and the rental requirements, with every machine's daily rate shown alongside. The 17P page, for example, explains that its tracks retract to 39 inches so it fits through a standard residential gate, the kind of detail that decides whether a machine suits a backyard job.

### Making renting simple

Most renters want three answers: what it costs, whether it can be delivered, and how to book. The site answers each with its own page: Rates & Delivery, Reserve Machine for booking dates, and Custom Quote for jobs that don't fit the standard rates. A "How renting works" section explains the process in three steps: pick the machine and dates, choose delivery or pickup, and start work.

The homepage also covers the questions contractors ask before they commit: flat-rate local delivery, operators available on request, and machines that arrive inspected and fueled. A delivery section names the towns served, including Chiloquin, Agency Lake, Fort Klamath and Sprague River, so renters can check their area without calling.

### Designed for the field

Many renters book from a phone at the job site, so the phone number is in the header on every page and the booking and quote links are always one tap away. The bold, industrial design matches the machines.

### Built with

Next.js, TypeScript and Tailwind CSS, hosted on Vercel, with LocalBusiness structured data that gives search engines the company's location.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'chiloquin-equipment-rentals'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### The business

BarakoBrews is a mobile coffee catering service in Southern California. It brings specialty coffee and baristas to weddings, corporate events, private celebrations and brand activations, and its name nods to barako, a coffee from the Philippines.

### Selling an experience, not a product

People booking event catering are planning something they care about, so the site has to feel like the event itself. The homepage opens with "Coffee worth gathering for" and moves through the events the team caters, the signature drinks, and the details that matter to hosts: freshly prepared drinks, friendly service, and setup and cleanup handled for them.

### Clear packages

Pricing questions come up in every inquiry, so the site sets out three packages, Essential Brew, Signature Brew and Grand Brew, in a "Packages & rates" section and on a page of their own. A separate menu page shows the drinks, and a gallery page shows the service in photos. The packages page describes each tier by guest count, hours of service and the number of baristas, lists the drinks, milk options and syrups included, and confirms that setup and breakdown are handled. A comparison table and a "Not sure which package fits your event?" prompt help hosts who are still deciding.

### Easy to book

Buttons throughout the homepage lead to the quote request page, and reviews from event hosts sit just before the final call to book. The navigation keeps the path short: Services, Packages, Menu, Gallery, About and FAQ, with the FAQ page answering common booking questions before they become emails.

### A partner brand

BarakoBrews works alongside Sugar Splash, a lemonade cart caterer. The site has a "Need lemonade too?" section that offers coffee and lemonade together and links to Sugar Splash, which links back. Hosts planning one event can book both drinks without starting from scratch.

### Search and structured data

The site describes the business as a CateringService in structured data, with Southern California, Los Angeles, Orange County and San Diego as its service area, so search engines can show it for local event catering searches.

### Built with

Next.js and Tailwind CSS, hosted on Vercel, with a warm espresso-and-cream color palette and expressive type that carry the brand across every page.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'barako-brews'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### What the site is

Peptide Health Digest is an educational reference site about bioactive peptides. It brings together compound profiles, summaries of published clinical studies, research news and a knowledge base, with a scientific notice page linked from the site.

### Organizing a lot of information

The challenge was structure: the site has more than 80 pages, and readers arrive with very different questions. The homepage introduces four main areas, the peptide directory, clinical studies, a dosing calculator and the knowledge base, and each has its own section of the site.

The peptide directory has a page for each compound, such as AOD-9604, BPC-157, CJC-1295, Epithalon, GHK-Cu and Ipamorelin. Readers can also browse by health and research category: weight management, metabolic health, tissue research and healing, longevity and cellular health, muscle and recovery, skin and beauty, cognitive and neuro health, and hormonal health.

### Studies and news

The clinical studies section summarizes published trials, such as the SELECT trial of semaglutide and the SURMOUNT-1 trial of tirzepatide, each on its own page. A news section covers new research, and two longer guides, one on GLP-1 medicines and one comparing hype with evidence, sit alongside them.

### Tools for readers

Preparation guides cover injectable, nasal and oral forms, and an educational calculator helps readers work through the arithmetic of reconstitution and measurement. It calculates concentration in mg/mL, dilution ratios and syringe measurements on U-100, U-50 and U-30 scales, and it states plainly that it only does the math: it doesn't decide whether an amount is appropriate, and readers are told to ask a qualified healthcare professional. A site search page and structured data with a search action let people and search engines find any compound quickly.

### Built with

Next.js, TypeScript and Tailwind CSS, hosted on Vercel. Each compound, study, category and article has its own address and title, which makes the site easy to navigate and lets search engines list each topic on its own.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'peptide-health-digest'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### What the store sells

Inspira is an online store for peptide products that leads with "Never compromise. Always USA made." Its catalog runs to dozens of products, each with its own page, and many compounds come in more than one form: vials, nasal sprays and capsules. Examples include BPC-157, BPC-157 with TB-500, CJC-1295 with Ipamorelin, Epitalon, GHK-Cu and NAD+.

### Helping shoppers find the right product

With that many products, browsing has to be easy. The homepage starts with a "Find what works for you" section, then the full catalog. Research hub pages group related compounds, and every product, including each form of a compound, has a page of its own.

### Trust and quality

Buyers of these products want proof of what they're getting, so the site gives quality its own place. A Certificate of Analysis (COA) page sits in the main navigation, and a "Why customers choose Inspira" section covers batch testing, certified quality and fast delivery. Shipping, refund, privacy and terms pages are all linked, so the policies are easy to check before ordering.

The COA page is a portal rather than a list of files. Buyers enter the lot number from their vial label or packing slip, or filter reports by lyophilized vials, nasal sprays and capsules. Each batch shows its HPLC purity result, lot number, testing lab and analysis date, with buttons to view or download the full report.

### Resellers

Inspira also sells through resellers. The homepage explains the program in three points: share products, earn 20% commission and use the reseller dashboard. Separate pages explain the program and handle registration, keeping the reseller journey apart from the retail store.

### Site structure

The navigation keeps to six items: Peptides, Research Hubs, COA, About, Resellers and Contact. With more than 100 pages in the sitemap, each with its own address, the site can be listed by search engines product by product.

### Built with

Next.js, TypeScript and Tailwind CSS, hosted on Vercel.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'inspira-peptides'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### The business

Sugar Splash is a lemonade cart caterer in Southern California. It serves freshly squeezed lemonade at weddings, birthdays, corporate events, baby and bridal showers, graduations and private events.

### A brand you can taste

Lemonade is a cheerful product, and the site is designed to feel that way: bright citrus colors, crisp serif headings and the line "Freshly squeezed moments." The homepage then gets practical, covering fresh ingredients, the cart's presentation, friendly service and how the cart suits a celebration, followed by everything included with each booking.

### From browsing to booking

Event planners usually want to know three things: what's on offer, what it costs and whether their date is free. The site answers them in order. "Choose your pour" shows the drinks, a packages page sets out the options, and "Ready to check date availability?" leads to the booking page. A page about the cart itself shows what arrives at the event, and a gallery page shows it in photos. The cart page covers the details hosts ask about: lemonade made from fresh lemon and calamansi juice with no syrups or powders, insulated dispensers that keep drinks cold on hot days, a compact cart that works indoors or outdoors, attendants who serve guests, custom flavors and styling to match the event. It finishes with how catering works, step by step.

Frequently asked questions are answered on the homepage and on their own page, and a section of kind words from event hosts adds reassurance before someone books.

### Planned for every kind of event

Each event type, from weddings to graduations, gets its own short section, so a visitor planning a birthday sees straight away that Sugar Splash does birthdays. The navigation stays short: Home, Our Cart, Packages, Gallery and FAQs.

### A partner brand

Sugar Splash works alongside BarakoBrews, a mobile coffee caterer. A partner link sits at the top of every page, and an "Ask about Barako Brews" section suggests pairing lemonade with coffee. BarakoBrews links back, so hosts can book both from either site.

### Built with

Next.js and Tailwind CSS, hosted on Vercel, with a responsive layout that keeps the booking path short on a phone.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'sugar-splash'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### What the site does

Discount Peptides compares the prices of research-use-only peptides across many vendors on one page. The site says prices are checked daily and new vendors are added regularly, and it states clearly that the products are for research use only and not for human or animal consumption.

### Comparing like with like

Prices from different vendors are hard to compare when vial sizes, forms and discount codes all differ. The site has a page for each compound, more than 70 in total, from 5-Amino-1MQ and AOD-9604 to BPC-157 and its blends, so a researcher can see every vendor's price for one compound in one place. Listings show the discount code for each vendor, and the site also compares shipping and payment options.

### Features for repeat visitors

People who buy regularly come back to check prices, so the site gives them reasons to: a "Hot vendor sales" section, a way to save favourite peptides so they don't lose them, and an invitation to follow along for new codes. A site search lets visitors jump straight to a compound, and the structured data tells search engines about it too.

### Transparency

A price index only works if people trust it. The site has an About page, a suppliers directory listing the vendors it tracks, and a disclosures link in the navigation. When someone searches for a compound the site doesn't cover, a "We don't list that compound" message explains why it isn't listed, instead of showing an empty page. The About page explains the method: prices are checked at the source every day, the site describes how suppliers present their testing, affiliate commissions are disclosed and kept separate from how vendors are ranked, and corrections are welcome. It also says plainly that being compared is not an endorsement.

### A related site

Discount Peptides links to Peptide Health Digest, a research reference site, so visitors who want the science behind a compound can read about it there.

### Built with

A lightweight site hosted on Vercel, with a clean dark index layout that keeps long price lists readable.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'discount-peptides'
   and coalesce(btrim(case_study), '') = '';

update public.projects
   set case_study = $case$### The business

Signature Outsourcing builds dedicated offshore teams in the Philippines, with its office in Cebu City. Its focus is construction and engineering: CAD design and drafting, project engineers, quantity surveyors, contract administration, structural design and construction bookkeeping.

### Explaining offshore staffing clearly

The audience is construction leaders abroad deciding whether to hire offshore staff. They need to know what roles are available, how the arrangement works and what it costs. The homepage leads with offshore CAD design and drafting, then sets out the company's main promises: savings of up to 75%, the top 1% of talent, and dedicated full-time staff.

### How it works, in four steps

A "4 simple steps" section explains the process: you provide a job description, Signature Outsourcing recruits candidates, your dedicated staff report to you daily, and the company manages the operations. A separate How It Works page goes into more detail, and there's an About page for the company. That page adds the practical details: staff can work from the office in Cebu I.T. Park, remotely or in a hybrid arrangement; clients hand-pick candidates; HR and IT are fully managed; and onboarding typically takes two to four weeks. The job description step even names the software a client might list, such as AutoCAD, Revit, CostX and Xero, and an FAQ answers the remaining questions.

### A page for each role

Each staffing category has its own page: CAD drafting, project coordinator, quantity surveyor and estimator, contract administrator, structural design and construction bookkeepers. An industry page covers civil engineering. A firm looking for one specific role finds a page written about it, which also helps the site appear in searches for those roles.

### Making the case with numbers

A savings calculator lets visitors estimate what an offshore CAD and engineering team would cost them, and a results section explains the savings claim and how candidates are selected. The page ends with an invitation to schedule a free consultation.

### Built with

Next.js and Tailwind CSS, hosted on Vercel, with a dark corporate design and Organization structured data that records the company's Cebu City address.

<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$
 where slug = 'signature-outsourcing'
   and coalesce(btrim(case_study), '') = '';
