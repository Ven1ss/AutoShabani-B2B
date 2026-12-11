export type LegalSection = {
  heading: string;
  paragraphs: string[];
};

export type LegalDocument = {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

const updated = '11 December 2026';
const updatedSq = '11 dhjetor 2026';

export const termsEn: LegalDocument = {
  title: 'Terms of Use',
  updated,
  intro:
    'These Terms of Use govern access to the Auto Shabani wholesale platform for automotive spare parts. By creating an account or by continuing after you are asked to accept these terms, you agree to them. If you do not agree, do not use the platform.',
  sections: [
    {
      heading: '1. Who we are',
      paragraphs: [
        'The platform is operated by Auto Shabani (“we”, “us”), a business that supplies automotive spare parts to trade customers. These terms are a contract between Auto Shabani and the person or business that opens an account (“you”).',
        'The platform is meant for businesses. If you are a private individual, mandatory consumer protections that apply to you still apply, and nothing in these terms removes them.',
      ],
    },
    {
      heading: '2. Your account',
      paragraphs: [
        'You must register with an email address you can open, and you must give your real given name, surname, and phone number. You must also give the company and delivery details we ask for when they apply to your account.',
        'You are responsible for keeping your password confidential and for activity under your account. Tell us promptly if you believe someone else is using it.',
        'We may refuse, suspend, or close an account that uses a false identity, a disposable email, or the platform for a purpose other than genuine trade purchases.',
      ],
    },
    {
      heading: '3. Personal information and acceptance',
      paragraphs: [
        'Before you use the catalog, place an order, or continue an existing session, you must confirm your name, surname, and phone number and accept these Terms of Use and the Privacy Notice then in force.',
        'We record the date and the version you accepted. If we change these terms in a way that affects your rights or obligations, we will ask you to accept the new version before you continue.',
        'Offers and product news are sent only if you opt in. You can withdraw that choice later without closing your account.',
      ],
    },
    {
      heading: '4. Orders, prices, and stock',
      paragraphs: [
        'A product page is an invitation to order, not a binding offer. Your order is an offer to buy. It becomes a contract when we accept it, which we may do by confirming the order in the platform or by dispatching the goods.',
        'Prices are shown in euro and are the prices stored for your account at the moment the order is placed. We may correct an obvious pricing error before acceptance. Stock shown in the catalog can change. If we cannot supply an item, we will not charge you for the part we do not supply.',
        'You must check that the part code, brand, and vehicle application are the ones you need. Compatibility information is assistance, not a guarantee that a part fits every vehicle.',
      ],
    },
    {
      heading: '5. Payment and delivery',
      paragraphs: [
        'Payment is by the method you choose at checkout, including cash on delivery or bank transfer. We may withhold dispatch until payment terms that apply to your account are met.',
        'Risk in the goods passes when they are delivered to the address you gave us, or when you or your carrier collect them. You must inspect the delivery within a reasonable time and tell us promptly about shortages or transport damage.',
      ],
    },
    {
      heading: '6. Defects and returns',
      paragraphs: [
        'If a part is defective or not the part you ordered, contact us with the order number. We will repair, replace, or refund that part, in line with the rights that apply to a business sale and any mandatory rights you have.',
        'Parts that were correctly supplied, fitted, or used cannot be returned unless we agree. Special-order items may be excluded from a voluntary return.',
      ],
    },
    {
      heading: '7. Acceptable use',
      paragraphs: [
        'You must not misuse the platform: do not attempt to break access controls, scrape the catalog in a way that degrades the service, place orders with no intention of paying, or upload unlawful content.',
        'You must not use another person’s identity or contact details.',
      ],
    },
    {
      heading: '8. Intellectual property',
      paragraphs: [
        'The platform, its design, and the catalog compilation belong to Auto Shabani or its licensors. You receive a limited right to use them to search for and order parts for your business. You do not receive a right to copy the catalog for a competing service.',
      ],
    },
    {
      heading: '9. Liability',
      paragraphs: [
        'We are liable for the goods and the service as required by the law that applies to the contract. We do not exclude liability for fraud, for death or personal injury caused by negligence, or for any other liability that cannot legally be limited.',
        'For business customers, we are not liable for loss of profit, loss of business, or indirect loss, except where the law does not allow that limit. Our total liability for a claim about an order is limited to the price you paid for the goods in that order, except where the law requires otherwise.',
      ],
    },
    {
      heading: '10. Suspension and ending access',
      paragraphs: [
        'We may suspend access if an account is pending approval, if payment is overdue, or if we reasonably believe these terms have been broken. You may ask us to close your account. We will keep records we are legally required to keep.',
      ],
    },
    {
      heading: '11. Law and disputes',
      paragraphs: [
        'These terms are governed by the law of the Republic of Albania. The courts of Tirana have jurisdiction, without removing any mandatory right you have to bring a claim in the courts of your place of residence where the law gives you that right.',
        'Please contact us first so we can try to resolve a dispute about an order.',
      ],
    },
    {
      heading: '12. Contact',
      paragraphs: [
        'Questions about these terms can be sent through the contact details Auto Shabani uses on its invoices and in your account correspondence. Please include your account email and, for an order, the order number.',
      ],
    },
  ],
};

export const privacyEn: LegalDocument = {
  title: 'Privacy Notice',
  updated,
  intro:
    'This notice explains how Auto Shabani uses personal data when you open an account, sign in, and order parts. It is written for the Law on Protection of Personal Data of the Republic of Albania and, where it applies because we deal with people in the European Economic Area, the EU General Data Protection Regulation (GDPR).',
  sections: [
    {
      heading: '1. Who is responsible',
      paragraphs: [
        'Auto Shabani is the controller of the personal data described here. Privacy requests can be made from your signed-in account or through the business contact shown on our invoices.',
      ],
    },
    {
      heading: '2. The data we use',
      paragraphs: [
        'Identity and contact: given name, surname, email address, phone number, company name, delivery address, and, if you provide them, fiscal number and VAT number.',
        'Account and security: login identifiers, the fact that your email was confirmed, password-reset events, and the date and version of the Terms of Use and Privacy Notice you accepted. We do not store your password in the application database. The authentication service stores it in a protected form.',
        'Orders: products, quantities, prices, payment method, comments, and delivery status.',
        'Technical data: session information needed to keep you signed in, your language choice, and a record of whether you allowed non-essential cookies.',
        'We do not ask for payment card numbers on this platform. Cash and bank-transfer payments are handled outside the card form.',
      ],
    },
    {
      heading: '3. Why we use it, and the legal basis',
      paragraphs: [
        'To create your account, identify you, and perform the contract for the parts you order, including delivery and customer support. The basis is steps taken at your request before a contract, and the contract itself.',
        'To keep invoices, tax, and accounting records. The basis is a legal obligation.',
        'To protect the platform, prevent false accounts, and secure sign-in. The basis is our legitimate interest in running a safe wholesale service. You can object where the law gives you that right.',
        'To send product news and offers, only if you tick that option. The basis is your consent. You can withdraw it at any time. Withdrawal does not affect orders already placed.',
        'We record your acceptance of these terms so we can show what you were told and when. The basis is our legal duty to demonstrate compliance, and the contract.',
      ],
    },
    {
      heading: '4. Who receives it',
      paragraphs: [
        'Staff who operate the platform and fulfil orders.',
        'Supabase, which hosts the database and authentication. Resend, or the authentication email service, which sends account and order messages.',
        'A carrier or payment counterparty when that is needed to deliver goods or collect a bank transfer.',
        'Authorities when the law requires us to disclose information, for example tax records.',
        'We do not sell your personal data.',
      ],
    },
    {
      heading: '5. Where it is processed',
      paragraphs: [
        'Hosting and email providers may process data outside Albania or the European Economic Area. Where that happens, we rely on the provider’s contractual safeguards, such as standard contractual clauses, or on a transfer that the law allows.',
      ],
    },
    {
      heading: '6. How long we keep it',
      paragraphs: [
        'Account details are kept while the account is open. If you ask us to close it, we delete or anonymise the profile unless we must keep specific records.',
        'Orders and invoices are kept for the period Albanian tax and accounting law requires, which can be several years after the invoice.',
        'The record of your acceptance of the terms is kept for as long as the account exists and for a limited period afterwards, so we can demonstrate that acceptance.',
        'Security logs are kept for a shorter period, unless we need them for an investigation.',
      ],
    },
    {
      heading: '7. Your rights',
      paragraphs: [
        'You can ask for access to your personal data, correction of inaccurate data, erasure, restriction, and, where the processing is based on a contract or consent and is automated, a copy in a portable form.',
        'You can object to processing based on legitimate interests, and you can withdraw marketing consent at any time.',
        'You can update your name, phone, company, and address in your profile. Email changes are handled by an administrator so the account stays tied to a verified address.',
        'You can complain to the Information and Data Protection Commissioner of the Republic of Albania (Komisioneri për të Drejtën e Informimit dhe Mbrojtjen e të Dhënave Personale). If the GDPR applies to you, you can also complain to the supervisory authority in your country.',
      ],
    },
    {
      heading: '8. Cookies',
      paragraphs: [
        'Essential cookies and local storage keep your session and security working. Language and similar preferences are stored only if you allow them in the cookie banner. You can change that choice by clearing the site data in your browser and choosing again.',
      ],
    },
    {
      heading: '9. Children',
      paragraphs: [
        'The platform is not for anyone under 18. We do not knowingly create accounts for children.',
      ],
    },
    {
      heading: '10. Changes',
      paragraphs: [
        'If this notice changes in a way that needs a new acknowledgement, we will ask you to read and accept the new version the next time you sign in. The version date is shown at the top of the notice.',
      ],
    },
  ],
};

export const termsSq: LegalDocument = {
  title: 'Kushtet e Përdorimit',
  updated: updatedSq,
  intro:
    'Këto Kushte Përdorimi rregullojnë hyrjen në platformën me shumicë të Auto Shabani për pjesë këmbimi automobilistike. Duke krijuar një llogari, ose duke vazhduar pasi ju kërkohet të pranoni këto kushte, ju pajtoheni me to. Nëse nuk pajtoheni, mos e përdorni platformën.',
  sections: [
    {
      heading: '1. Kush jemi',
      paragraphs: [
        'Platformën e administron Auto Shabani (“ne”), një biznes që furnizon pjesë këmbimi automobilistike për klientë tregtarë. Këto kushte janë një kontratë mes Auto Shabani dhe personit ose biznesit që hap një llogari (“ju”).',
        'Platforma është menduar për biznese. Nëse jeni individ privat, mbrojtjet e detyrueshme të konsumatorit që ju takojnë mbeten në fuqi dhe asgjë në këto kushte nuk i heq ato.',
      ],
    },
    {
      heading: '2. Llogaria juaj',
      paragraphs: [
        'Duhet të regjistroheni me një adresë email që mund ta hapni, dhe të jepni emrin, mbiemrin dhe numrin e telefonit të vërtetë. Duhet të jepni edhe kompaninë dhe të dhënat e dorëzimit kur ato i përkasin llogarisë suaj.',
        'Ju mbani përgjegjësi për fjalëkalimin dhe për veprimtarinë në llogarinë tuaj. Na njoftoni menjëherë nëse dyshoni se dikush tjetër po e përdor.',
        'Mund të refuzojmë, pezullojmë ose mbyllim një llogari që përdor identitet të rremë, email të përkohshëm, ose platformën për një qëllim tjetër nga blerjet e vërteta tregtare.',
      ],
    },
    {
      heading: '3. Të dhënat personale dhe pranimi',
      paragraphs: [
        'Para se të përdorni katalogun, të bëni një porosi, ose të vazhdoni një sesion ekzistues, duhet të konfirmoni emrin, mbiemrin dhe telefonin, dhe të pranoni këto Kushte Përdorimi dhe Njoftimin e Privatësisë në fuqi.',
        'Ne regjistrojmë datën dhe versionin që pranuat. Nëse i ndryshojmë kushtet në një mënyrë që prek të drejtat ose detyrimet tuaja, do t’ju kërkojmë të pranoni versionin e ri para se të vazhdoni.',
        'Lajmet dhe ofertat dërgohen vetëm nëse zgjidhni atë opsion. Mund ta tërhiqni atë zgjedhje më vonë pa e mbyllur llogarinë.',
      ],
    },
    {
      heading: '4. Porositë, çmimet dhe stoku',
      paragraphs: [
        'Faqja e produktit është ftesë për të porositur, jo ofertë e detyrueshme. Porosia juaj është ofertë për të blerë. Ajo bëhet kontratë kur ne e pranojmë, gjë që mund ta bëjmë duke e konfirmuar porosinë në platformë ose duke dërguar mallin.',
        'Çmimet janë në euro dhe janë çmimet e ruajtura për llogarinë tuaj në çastin e porosisë. Mund të ndreqim një gabim të qartë çmimi para pranimit. Stoku në katalog mund të ndryshojë. Nëse nuk mund të furnizojmë një artikull, nuk ju ngarkojmë për pjesën që nuk furnizohet.',
        'Duhet të kontrolloni që kodi, marka dhe përshtatja e mjetit janë ato që ju nevojiten. Informacioni i përputhshmërisë është ndihmë, jo garanci që pjesa i përshtatet çdo mjeti.',
      ],
    },
    {
      heading: '5. Pagesa dhe dorëzimi',
      paragraphs: [
        'Pagesa bëhet me mënyrën që zgjidhni në arkë, përfshirë para në dorëzim ose transfertë bankare. Mund të mbajmë dërgesën derisa të plotësohen kushtet e pagesës së llogarisë suaj.',
        'Rreziku i mallit kalon kur ai dorëzohet në adresën që na keni dhënë, ose kur ju ose transportuesi juaj e merr. Duhet ta kontrolloni dorëzimin brenda një kohe të arsyeshme dhe të na njoftoni shpejt për mungesa ose dëmtime gjatë transportit.',
      ],
    },
    {
      heading: '6. Defektet dhe kthimet',
      paragraphs: [
        'Nëse një pjesë është me defekt ose nuk është pjesa që porositët, na kontaktoni me numrin e porosisë. Do ta riparojmë, zëvendësojmë ose rimbursojmë atë pjesë, në përputhje me të drejtat që vlejnë për një shitje biznesi dhe me çdo të drejtë të detyrueshme që keni.',
        'Pjesët që janë furnizuar saktë, montuar ose përdorur nuk kthehen, përveç kur biem dakord. Artikujt me porosi të posaçme mund të përjashtohen nga një kthim vullnetar.',
      ],
    },
    {
      heading: '7. Përdorimi i lejuar',
      paragraphs: [
        'Nuk duhet ta keqpërdorni platformën: mos tentoni të thyeni kontrollet e hyrjes, mos e kopjoni katalogun në një mënyrë që e rëndon shërbimin, mos bëni porosi pa qëllim pagese dhe mos ngarkoni përmbajtje të paligjshme.',
        'Nuk duhet të përdorni identitetin ose të dhënat e kontaktit të një personi tjetër.',
      ],
    },
    {
      heading: '8. Pronësia intelektuale',
      paragraphs: [
        'Platforma, pamja e saj dhe përmbledhja e katalogut i përkasin Auto Shabani ose licencuesve të saj. Ju merrni një të drejtë të kufizuar për t’i përdorur ato për të kërkuar dhe porositur pjesë për biznesin tuaj. Nuk merrni të drejtë ta kopjoni katalogun për një shërbim konkurrent.',
      ],
    },
    {
      heading: '9. Përgjegjësia',
      paragraphs: [
        'Ne përgjigjemi për mallin dhe shërbimin siç e kërkon ligji që zbatohet për kontratën. Nuk përjashtojmë përgjegjësinë për mashtrim, për vdekje ose dëmtim personal të shkaktuar nga pakujdesia, ose për çdo përgjegjësi tjetër që ligji nuk lejon të kufizohet.',
        'Për klientët biznes, nuk përgjigjemi për humbje fitimi, humbje biznesi ose humbje të tërthortë, përveç kur ligji nuk e lejon atë kufi. Përgjegjësia jonë totale për një kërkesë rreth një porosie kufizohet në çmimin që paguahet për mallin e asaj porosie, përveç kur ligji kërkon ndryshe.',
      ],
    },
    {
      heading: '10. Pezullimi dhe mbyllja',
      paragraphs: [
        'Mund të pezullojmë hyrjen nëse llogaria pret miratim, nëse pagesa ka vonesë, ose nëse kemi arsye të besojmë se këto kushte janë thyer. Ju mund të kërkoni mbylljen e llogarisë. Do të mbajmë regjistrat që ligji na detyron t’i mbajmë.',
      ],
    },
    {
      heading: '11. Ligji dhe mosmarrëveshjet',
      paragraphs: [
        'Këto kushte drejtohen nga ligji i Republikës së Shqipërisë. Gjykatat e Tiranës kanë juridiksion, pa hequr ndonjë të drejtë të detyrueshme që keni për të ngritur një kërkesë në gjykatat e vendbanimit tuaj, kur ligji jua jep atë të drejtë.',
        'Ju lutemi na kontaktoni së pari, që të provojmë ta zgjidhim një mosmarrëveshje për një porosi.',
      ],
    },
    {
      heading: '12. Kontakti',
      paragraphs: [
        'Pyetjet për këto kushte mund të dërgohen përmes të dhënave të kontaktit që Auto Shabani përdor në faturat e saj dhe në letërkëmbimin e llogarisë. Ju lutemi përfshini emailin e llogarisë dhe, për një porosi, numrin e porosisë.',
      ],
    },
  ],
};

export const privacySq: LegalDocument = {
  title: 'Njoftimi i Privatësisë',
  updated: updatedSq,
  intro:
    'Ky njoftim shpjegon si Auto Shabani përdor të dhënat personale kur hapni një llogari, hyni dhe porosisni pjesë. Ai është shkruar për Ligjin për Mbrojtjen e të Dhënave Personale të Republikës së Shqipërisë dhe, kur zbatohet sepse kemi të bëjmë me persona në Zonën Ekonomike Evropiane, për Rregulloren e Përgjithshme të BE-së për Mbrojtjen e të Dhënave (GDPR).',
  sections: [
    {
      heading: '1. Kush është përgjegjës',
      paragraphs: [
        'Auto Shabani është kontrolluesi i të dhënave personale të përshkruara këtu. Kërkesat për privatësinë mund të bëhen nga llogaria juaj e hapur ose përmes kontaktit të biznesit që shfaqet në faturat tona.',
      ],
    },
    {
      heading: '2. Të dhënat që përdorim',
      paragraphs: [
        'Identiteti dhe kontakti: emri, mbiemri, adresa e emailit, numri i telefonit, emri i kompanisë, adresa e dorëzimit dhe, nëse i jepni, numri fiskal dhe numri i TVSH-së.',
        'Llogaria dhe siguria: identifikuesit e hyrjes, fakti që email-i u konfirmua, ngjarjet e rivendosjes së fjalëkalimit, dhe data e versioni i Kushteve të Përdorimit dhe i Njoftimit të Privatësisë që pranuat. Fjalëkalimin nuk e ruajmë në bazën e aplikacionit. Shërbimi i autentikimit e ruan atë në formë të mbrojtur.',
        'Porositë: produktet, sasitë, çmimet, mënyra e pagesës, komentet dhe statusi i dorëzimit.',
        'Të dhëna teknike: informacioni i sesionit që ju mban të kyçur, zgjedhja e gjuhës, dhe një regjistër nëse keni lejuar cookies jo thelbësore.',
        'Nuk kërkojmë numra kartash pagese në këtë platformë. Pagesat cash dhe me transfertë trajtohen jashtë formularit të kartës.',
      ],
    },
    {
      heading: '3. Pse i përdorim, dhe baza ligjore',
      paragraphs: [
        'Për të krijuar llogarinë, për t’ju identifikuar dhe për të zbatuar kontratën e pjesëve që porosisni, përfshirë dorëzimin dhe mbështetjen. Baza janë hapat para kontratës me kërkesën tuaj, dhe vetë kontrata.',
        'Për të mbajtur fatura dhe regjistra tatimorë e kontabël. Baza është një detyrim ligjor.',
        'Për të mbrojtur platformën, për të penguar llogari të rreme dhe për të siguruar hyrjen. Baza është interesi ynë i ligjshëm për një shërbim të sigurt me shumicë. Mund të kundërshtoni kur ligji jua jep atë të drejtë.',
        'Për të dërguar lajme dhe oferta produktesh, vetëm nëse e zgjidhni atë opsion. Baza është pëlqimi juaj. Mund ta tërhiqni në çdo kohë. Tërheqja nuk prek porositë e bëra tashmë.',
        'Regjistrojmë pranimin tuaj të këtyre kushteve që të tregojmë çfarë ju është thënë dhe kur. Baza është detyra jonë ligjore për të provuar përputhjen, dhe kontrata.',
      ],
    },
    {
      heading: '4. Kush i merr',
      paragraphs: [
        'Stafi që administron platformën dhe plotëson porositë.',
        'Supabase, që pret bazën e të dhënave dhe autentikimin. Resend, ose shërbimi i email-it të autentikimit, që dërgon mesazhet e llogarisë dhe të porosive.',
        'Një transportues ose palë pagese kur kjo nevojitet për të dorëzuar mallin ose për të mbledhur një transfertë bankare.',
        'Autoritetet kur ligji na detyron të japim informacion, për shembull regjistrat tatimorë.',
        'Ne nuk i shesim të dhënat tuaja personale.',
      ],
    },
    {
      heading: '5. Ku përpunohen',
      paragraphs: [
        'Ofruesit e hostingut dhe të email-it mund t’i përpunojnë të dhënat jashtë Shqipërisë ose Zonës Ekonomike Evropiane. Kur kjo ndodh, mbështetemi te masat kontraktore të ofruesit, si klauzolat kontraktore standarde, ose te një transferim që ligji e lejon.',
      ],
    },
    {
      heading: '6. Sa kohë i mbajmë',
      paragraphs: [
        'Të dhënat e llogarisë mbahen sa kohë llogaria është e hapur. Nëse kërkoni ta mbyllni, i fshijmë ose i anonimizojmë, përveç kur duhet të mbajmë regjistra të caktuar.',
        'Porositë dhe faturat mbahen për periudhën që kërkon ligji tatimor dhe kontabël shqiptar, e cila mund të jetë disa vjet pas faturës.',
        'Regjistri i pranimit të kushteve mbahet sa kohë ekziston llogaria dhe për një periudhë të kufizuar më pas, që të provojmë atë pranim.',
        'Regjistrat e sigurisë mbahen për një periudhë më të shkurtër, përveç kur na duhen për një hetim.',
      ],
    },
    {
      heading: '7. Të drejtat tuaja',
      paragraphs: [
        'Mund të kërkoni qasje te të dhënat tuaja personale, ndreqje të të dhënave të pasakta, fshirje, kufizim dhe, kur përpunimi bazohet në kontratë ose pëlqim dhe është i automatizuar, një kopje në formë të lëvizshme.',
        'Mund të kundërshtoni përpunimin e bazuar në interesa të ligjshme, dhe mund të tërhiqni pëlqimin e marketingut në çdo kohë.',
        'Mund t’i përditësoni emrin, telefonin, kompaninë dhe adresën te profili. Ndryshimet e email-it i trajton një administrator, që llogaria të mbetet e lidhur me një adresë të verifikuar.',
        'Mund të ankoheni te Komisioneri për të Drejtën e Informimit dhe Mbrojtjen e të Dhënave Personale i Republikës së Shqipërisë. Nëse GDPR ju zbatohet, mund të ankoheni edhe te autoriteti mbikëqyrës i vendit tuaj.',
      ],
    },
    {
      heading: '8. Cookies',
      paragraphs: [
        'Cookies thelbësore dhe ruajtja lokale e mbajnë sesionin dhe sigurinë. Gjuha dhe preferenca të ngjashme ruhen vetëm nëse i lejoni te baneri i cookies. Mund ta ndryshoni atë zgjedhje duke pastruar të dhënat e faqes në shfletues dhe duke zgjedhur përsëri.',
      ],
    },
    {
      heading: '9. Fëmijët',
      paragraphs: [
        'Platforma nuk është për persona nën 18 vjeç. Ne nuk krijojmë me dijeni llogari për fëmijë.',
      ],
    },
    {
      heading: '10. Ndryshimet',
      paragraphs: [
        'Nëse ky njoftim ndryshon në një mënyrë që kërkon një konfirmim të ri, do t’ju kërkojmë ta lexoni dhe ta pranoni versionin e ri herën tjetër që hyni. Data e versionit tregohet në krye të njoftimit.',
      ],
    },
  ],
};
