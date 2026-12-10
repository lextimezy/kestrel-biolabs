/* ==========================================================================
   Kestrel BioLabs — default seed data
   Note: everything below is placeholder copy. The information architecture
   follows a typical research-grade peptide supplier, but the brand name,
   taglines and contact details are fictional and can be replaced wholesale
   from admin.html. Product entries use generic compound names from published
   literature and contain no pricing or transactional data.
   ========================================================================== */
(function (global) {
  'use strict';

  var DEFAULT_DATA = {
    version: '1.2.0',

    /* Content language of this seed. store.js uses it to migrate stale data. */
    locale: 'en',

    /* 种子内容修订号：改动了默认文案/条目结构时递增，触发旧本地数据回到新种子 */
    seed: 2,

    site: {
      brandName: 'KESTREL',
      brandSub: 'BIOLABS',
      brandMark: 'K',
      legalName: 'Kestrel BioLabs (placeholder entity name)',
      tagline: 'Research-grade peptides · Batch-traceable · Documentation published',
      eyebrow: 'Research-grade peptide supply · Batch traceability',
      heroTitle: 'Every batch,',
      heroTitleAccent: 'open to verification.',
      heroSub:
        'Lyophilised vials and pre-filled pens, both filled from the same third-party tested material. This site presents product data, test reports and research focus only — there is no online checkout.',
      searchPlaceholder: 'Search compounds, aliases or codes…',
      popularLabel: 'Frequently searched:',
      popularChips: ['BPC-157', 'GHK-Cu', 'MOTS-c', 'TB-500', 'Semax', 'NAD+'],
      noticeText: 'This site is a product data and test report showcase — ',
      noticeStrong: 'no online ordering or payment',
      /* k = count source: products / reports / formats are counted automatically; custom uses the hand-typed n */
      stats: [
        { k: 'products', n: '', unit: '', t: 'Compounds in catalogue' },
        { k: 'reports', n: '', unit: '', t: 'Published test reports' },
        { k: 'custom', n: '≥99', unit: '%', t: 'HPLC purity reference' },
        { k: 'formats', n: '', unit: '', t: 'Dosage formats (vial / pen)' }
      ],
      ctaPrimary: 'Browse the product centre',
      ctaSecondary: 'Submit an enquiry',
      seoTitle: 'Kestrel BioLabs — Research-grade peptide data and test reports',
      seoDesc: 'Product data, batch test reports and research focus for research-grade lyophilised peptide vials and pre-filled pens. For laboratory research use only.'
    },

    contact: {
      email: 'research@example-lab.com',
      phone: '+00 000 0000 0000',
      wechat: 'KestrelLab (placeholder)',
      hours: 'Mon–Fri 09:00–18:00 (placeholder)',
      address: 'No. 0 Example Road, Example District · R&D Park, Block B (placeholder address)',
      responseNote: 'We normally answer documentation requests and enquiries within one business day.'
    },

    company: {
      founded: '2026 (placeholder)',
      focus: 'Formulation, batch testing and public documentation of research-grade peptide material',
      testing: 'Independent third-party testing (placeholder laboratory name); reports are published per batch number and can be checked one by one',
      formats: 'Lyophilised vials and pre-filled pens (filled from the same batch of material)',
      storage: 'Lyophilised: cool, dry and protected from light. After reconstitution: refrigerate at 2–8 °C and record the opening time',
      support: 'Documentation requests, batch verification, research-focus briefing',
      compliance: 'All products are for laboratory research use only — not for diagnosis, treatment or prevention of disease in humans or animals'
    },

    story: {
      eyebrow: 'How we work',
      title: 'Verifiability as the default, ',
      accent: 'not as an extra.',
      lead: 'The real risk with research-grade material is not the price. It is unclear provenance, mismatched batches and documentation you cannot find. So we leave a trail at every step and publish it.',
      quote:
        'We are not trying to be the cheapest supplier. We only aim to be the one where every batch can be traced. Research data should rest on traceable material.',
      quoteBy: 'Kestrel BioLabs team · Internal quality principles',
      items: [
        {
          n: 'I.',
          t: 'A single material source',
          d: 'No supplier rotation, no marketplace brokerage. A <b>fixed production partner</b> issues a release test for every batch, so batch-to-batch consistency comes from the process rather than from luck.'
        },
        {
          n: 'II.',
          t: 'Independent third-party testing',
          d: 'Beyond the release test, selected batches are <b>sent to an independent laboratory</b>, and the original report is published next to the batch number.'
        },
        {
          n: 'III.',
          t: 'Two formats, one batch',
          d: 'Vials and pens are <b>filled from the same batch of material</b>, closing the common gap where the vial has been tested but the pen has not.'
        },
        {
          n: 'IV.',
          t: 'Published data, not promises',
          d: 'Test reports, batch codes, storage conditions and research-focus notes all sit on the page, so <b>anyone can verify them</b> without contacting support first.'
        }
      ]
    },

    faqs: [
      {
        q: 'How should lyophilised peptides be stored?',
        a: 'Keep the lyophilised material in a <b>cool, dry place protected from light</b>; for long-term storage we recommend 2–8 °C. After reconstitution, refrigerate and record the reconstitution time and working shelf life in your lab notebook.'
      },
      {
        q: 'Does temperature during shipping affect quality?',
        a: '<b>In the lyophilised (freeze-dried) state, peptides are relatively stable over short ambient transit.</b> Move the shipment into the specified storage conditions as soon as it arrives. Pre-filled pens contain liquid and should travel cold.'
      },
      {
        q: 'How do I verify the test report for a given batch?',
        a: 'Every product page shows a <b>batch number</b>, and the matching reports are listed on the Reports page. Each report carries the sample code, the test items and the results, so you can compare it line by line against the product label.'
      },
      {
        q: 'What is the difference between a lyophilised vial and a pre-filled pen?',
        a: 'Both are <b>filled from the same batch of material</b>. The vial is reconstituted and aliquoted in your own lab, which gives you exact control over concentration; the pen is a sealed multi-dose device that removes preparation steps and fits neatly into a fixed SOP.'
      },
      {
        q: 'Do you provide product data and research background?',
        a: 'Yes. Product pages carry a compound overview, research focus, specifications, storage conditions and a test report index. <b>If you need the fuller documentation pack, request it through the enquiry form.</b>'
      },
      {
        q: 'Why are there no prices on this site?',
        a: 'This site is a <b>product data and test report showcase</b>. There is no online ordering, cart or payment. Intended use, institutional eligibility and required quantity all affect supply arrangements, so please use the enquiry channel.'
      },
      {
        q: 'What are the limits of intended use?',
        a: 'All products are <b>for laboratory research use only</b> and must not be used to diagnose, treat or prevent disease in humans or animals. Users are responsible for confirming the rules that apply in their region and institution.'
      }
    ],

    reviews: [
      {
        n: 'Placeholder review A',
        s: 'University laboratory · research group',
        t: 'Batch numbers and test reports line up one to one, which is not common among suppliers in this space. The documentation is well organised and saved us a lot of checking.'
      },
      {
        n: 'Placeholder review B',
        s: 'Biotech company · R&D department',
        t: 'Getting vials and pens from the same batch made our control experiments much cleaner. Enquiries were answered quickly, with data rather than sales language.'
      },
      {
        n: 'Placeholder review C',
        s: 'Independent researcher',
        t: 'Storage conditions, reconstitution guidance and test items are all on the page, so I do not have to keep asking support. Very friendly to anyone running reproducible work.'
      }
    ],

    categories: [
      { id: 'recovery', name: 'Tissue repair research', en: 'Recovery' },
      { id: 'metabolic', name: 'Metabolic research', en: 'Metabolic' },
      { id: 'nootropic', name: 'Neurocognitive research', en: 'Nootropic' },
      { id: 'energy', name: 'Energy & mitochondria', en: 'Energy' },
      { id: 'aesthetics', name: 'Skin & hair research', en: 'Aesthetics' },
      { id: 'supplies', name: 'Lab supplies', en: 'Supplies' }
    ],

    formats: [
      { id: 'vial', name: 'Lyophilised vial', en: 'Vial', note: 'Reconstitute in-house · concentration under your control' },
      { id: 'pen', name: 'Pre-filled pen', en: 'Pen', note: 'Sealed multi-dose · cold-chain shipping' }
    ],

    /* ---------------- Products (placeholder entries) ---------------- */
    products: [
      {
        id: 'bpc-157',
        name: 'BPC-157',
        subtitle: '10 mg · Lyophilised vial / Pre-filled pen',
        category: 'recovery',
        formats: ['vial', 'pen'],
        specs: ['10 mg', '20 mg'],
        purity: '≥99% (HPLC)',
        batch: 'KB-BC10-0126',
        cas: '137525-51-0',
        mw: '1419.53 g/mol',
        sequence: 'Gly-Glu-Pro-Pro-Pro-Gly-Lys-Pro-Ala-Asp-Asp-Ala-Gly-Leu-Val',
        badge: 'Frequently searched',
        featured: true,
        rank: 1,
        addedAt: '2026-11',
        status: 'published',
        summary: 'A 15-amino-acid peptide fragment supplied as lyophilised powder. Widely cited in basic research models of tissue repair and angiogenesis.',
        description: [
          'BPC-157 is a 15-amino-acid fragment derived from a stable region of a protective protein found in gastric juice. This entry is lyophilised material for laboratory research use.',
          'It is supplied as a lyophilised vial so you can reconstitute it to your own experimental design and control concentration precisely; the same batch can also be filled into pre-filled pens.',
          'Every batch carries a batch number and a third-party test report index, which can be checked by batch number on the Reports page.'
        ],
        researchFocus: ['Tissue repair models', 'Angiogenesis research', 'Inflammatory response mechanisms'],
        storage: 'Lyophilised: cool, dry, protected from light; 2–8 °C for long-term storage. After reconstitution: refrigerate at 2–8 °C and avoid repeated freeze-thaw cycles.',
        appearance: 'White to off-white lyophilised powder',
        reportIds: ['RPT-BC10-0126', 'RPT-BC10-0126-HM']
      },
      {
        id: 'tb-500',
        name: 'TB-500',
        subtitle: '10 mg · Lyophilised vial / Pre-filled pen',
        category: 'recovery',
        formats: ['vial', 'pen'],
        specs: ['10 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-TB10-0126',
        cas: '77591-33-4',
        mw: '4963.50 g/mol',
        sequence: 'Ac-Ser-Asp-Lys-Pro-Asp-Met-Ala-Glu-Ile-Glu-Lys-Phe-Asp-Lys-Ser-Lys-Leu-Lys-Lys-Thr-Glu-Thr-Gln-Glu-Lys-Asn-Pro-Leu-Pro-Ser-Lys-Glu-Thr-Ile-Glu-Gln-Glu-Lys-Gln-Ala-Gly-Glu-Ser',
        badge: '',
        featured: true,
        rank: 2,
        addedAt: '2026-10',
        status: 'published',
        summary: 'A synthetic fragment of the thymosin β-4 N-terminal region, supplied as lyophilised powder. Common in in-vitro work on cell migration and tissue remodelling.',
        description: [
          'TB-500 is a synthetic peptide fragment covering the N-terminal region of thymosin β-4, widely referenced in basic research on cell migration and cytoskeletal regulation.',
          'Both the lyophilised vial and the pre-filled pen are filled from the same batch of material, which removes batch differences between formats.',
          'Storage and reconstitution conditions are listed in the specification table; record the reconstitution time in your lab notebook.'
        ],
        researchFocus: ['Cell migration and cytoskeleton', 'Tissue remodelling models', 'Injury repair mechanisms'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C and use within a short period.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-TB10-0126']
      },
      {
        id: 'ghk-cu',
        name: 'GHK-Cu',
        subtitle: '50 mg · Lyophilised vial / Pre-filled pen',
        category: 'aesthetics',
        formats: ['vial', 'pen'],
        specs: ['50 mg', '100 mg'],
        purity: '≥99% (HPLC)',
        batch: 'KB-CU50-0126',
        cas: '49557-75-7',
        mw: '403.92 g/mol',
        sequence: 'Gly-His-Lys : Cu(II)',
        badge: 'Frequently searched',
        featured: true,
        rank: 3,
        addedAt: '2026-11',
        status: 'published',
        summary: 'Copper tripeptide-1, supplied as blue lyophilised powder. Frequently cited in basic research on the dermal matrix and hair follicles.',
        description: [
          'GHK-Cu is a complex of the glycine-histidine-lysine tripeptide with a copper ion. Its characteristic blue colour is one of the visual identification cues.',
          'It is common in work on extracellular matrix regulation and antioxidant mechanisms. The lyophilised powder is reconstituted in a suitable solvent at a concentration set by your experimental design.',
          'Because the copper complex is light sensitive, handle and store it protected from light throughout.'
        ],
        researchFocus: ['Extracellular matrix regulation', 'Antioxidant mechanisms', 'Hair follicle research'],
        storage: 'Lyophilised: protected from light, dry, 2–8 °C. After reconstitution: refrigerate protected from light.',
        appearance: 'Blue to blue-violet lyophilised powder',
        reportIds: ['RPT-CU50-0126']
      },
      {
        id: 'mots-c',
        name: 'MOTS-c',
        subtitle: '10 mg · Lyophilised vial / Pre-filled pen',
        category: 'metabolic',
        formats: ['vial', 'pen'],
        specs: ['10 mg', '20 mg', '40 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-MC10-0126',
        cas: '1627580-64-6',
        mw: '2174.64 g/mol',
        sequence: 'Met-Arg-Trp-Gln-Glu-Met-Gly-Tyr-Ile-Phe-Tyr-Pro-Arg-Lys-Leu-Arg',
        badge: '',
        featured: true,
        rank: 4,
        addedAt: '2026-10',
        status: 'published',
        summary: 'A 16-amino-acid mitochondria-derived peptide, supplied as lyophilised powder. Common in basic research on mitochondrial function and metabolic homeostasis.',
        description: [
          'MOTS-c is a short peptide encoded by the mitochondrial genome and has attracted wide attention in work on energy metabolism and stress response.',
          'Several vial sizes are available to suit different experimental scales; the same batch can also be filled into pre-filled pens.',
          'The molecular weight and sequence in the specification table let you check theoretical values, while the test report gives measured purity.'
        ],
        researchFocus: ['Mitochondrial function', 'Metabolic homeostasis', 'Exercise stress models'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-MC10-0126']
      },
      {
        id: 'cjc-ipamorelin',
        name: 'CJC-1295 (no DAC) / Ipamorelin',
        subtitle: '10 mg · Lyophilised vial / Pre-filled pen',
        category: 'recovery',
        formats: ['vial', 'pen'],
        specs: ['10 mg', '20 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-CI10-0126',
        cas: '863288-34-0 / 170851-70-4',
        mw: '3367.97 / 711.85 g/mol',
        sequence: 'Blended peptide segments (see documentation pack)',
        badge: 'Blend',
        featured: true,
        rank: 5,
        addedAt: '2026-09',
        status: 'published',
        summary: 'A lyophilised blend of two peptides, common in basic research on the endocrine axis and pulsatile growth hormone release.',
        description: [
          'This entry is a lyophilised blend of CJC-1295 (without DAC) and ipamorelin, mixed at the stated ratio before freeze-drying.',
          'The test report gives retention time and peak area for each component separately, so you can confirm the ratio.',
          'If you need a single-component entry, see the other items in the product centre.'
        ],
        researchFocus: ['Endocrine axis research', 'Pulsatile secretion models', 'Receptor selectivity'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-CI10-0126']
      },
      {
        id: 'semax',
        name: 'Semax',
        subtitle: '10 mg · Lyophilised vial / Pre-filled pen',
        category: 'nootropic',
        formats: ['vial', 'pen'],
        specs: ['10 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-XA10-0126',
        cas: '80714-61-0',
        mw: '813.92 g/mol',
        sequence: 'Ac-Met-Glu-His-Phe-Pro-Gly-Pro',
        badge: '',
        featured: false,
        rank: 6,
        addedAt: '2026-10',
        status: 'published',
        summary: 'A heptapeptide with an acetylated N-terminus. Common in basic research models of neuroprotection and cognition.',
        description: [
          'Semax is an analogue of the ACTH(4-7) fragment, acetylated at the N-terminus to improve stability.',
          'It is supplied as a lyophilised vial; the specification table lists the theoretical molecular weight and sequence for comparison against mass spectrometry results.',
          'Refrigerate after reconstitution and use within the working shelf life.'
        ],
        researchFocus: ['Neuroprotection models', 'Cognitive behaviour', 'Neurotrophic factors'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-XA10-0126']
      },
      {
        id: 'selank',
        name: 'Selank',
        subtitle: '10 mg · Lyophilised vial',
        category: 'nootropic',
        formats: ['vial'],
        specs: ['10 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-SK10-0126',
        cas: '129954-34-3',
        mw: '751.89 g/mol',
        sequence: 'Thr-Lys-Pro-Arg-Pro-Gly-Pro',
        badge: '',
        featured: false,
        rank: 7,
        addedAt: '2026-09',
        status: 'published',
        summary: 'A heptapeptide analogue of a thyrotropin-releasing hormone fragment. Common in basic research on anxiety-like behaviour and immune modulation.',
        description: [
          'Selank is an analogue of the endogenous tetrapeptide tuftsin and is referenced in neurobehavioural and immune-modulation research.',
          'This entry is currently supplied as a lyophilised vial only.',
          'Test reports are published per batch; the batch number is in the specification table.'
        ],
        researchFocus: ['Behavioural models', 'Immune modulation', 'Neurotransmitter systems'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-SK10-0126']
      },
      {
        id: 'kpv',
        name: 'KPV',
        subtitle: '10 mg · Lyophilised vial',
        category: 'recovery',
        formats: ['vial'],
        specs: ['10 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-KV10-0126',
        cas: '67727-97-3',
        mw: '340.42 g/mol',
        sequence: 'Lys-Pro-Val',
        badge: '',
        featured: false,
        rank: 8,
        addedAt: '2026-08',
        status: 'published',
        summary: 'A tripeptide fragment supplied as lyophilised powder. Common in basic research on inflammatory signalling and mucosal tissue.',
        description: [
          'KPV is the C-terminal tripeptide fragment of α-melanocyte-stimulating hormone and is used as a control design in inflammatory signalling research.',
          'Its low molecular weight usually gives clean HPLC and mass spectrometry results, which makes verification straightforward.',
          'This entry is supplied as a lyophilised vial only.'
        ],
        researchFocus: ['Inflammatory signalling pathways', 'Mucosal barrier models', 'Cytokine regulation'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-KV10-0126']
      },
      {
        id: 'epithalon',
        name: 'Epithalon',
        subtitle: '50 mg · Lyophilised vial',
        category: 'energy',
        formats: ['vial'],
        specs: ['50 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-EI50-0126',
        cas: '307297-39-8',
        mw: '390.35 g/mol',
        sequence: 'Ala-Glu-Asp-Gly',
        badge: '',
        featured: false,
        rank: 9,
        addedAt: '2026-08',
        status: 'published',
        summary: 'A tetrapeptide supplied as lyophilised powder. Common in basic research on telomeres and cellular senescence.',
        description: [
          'Epithalon is the tetrapeptide Ala-Glu-Asp-Gly, referenced in research on cellular senescence and telomeres.',
          'It is supplied as a 50 mg lyophilised vial, which suits designs needing a higher starting amount.',
          'Test reports are published per batch.'
        ],
        researchFocus: ['Cellular senescence models', 'Telomere research', 'Antioxidant enzyme systems'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-EI50-0126']
      },
      {
        id: 'nad-plus',
        name: 'NAD+',
        subtitle: '500 mg · Lyophilised vial',
        category: 'energy',
        formats: ['vial'],
        specs: ['500 mg', '1000 mg'],
        purity: '≥99% (HPLC)',
        batch: 'KB-NAD500-0126',
        cas: '53-84-9',
        mw: '663.43 g/mol',
        sequence: 'Nicotinamide adenine dinucleotide (non-peptide small molecule)',
        badge: 'Non-peptide',
        featured: false,
        rank: 10,
        addedAt: '2026-07',
        status: 'published',
        summary: 'A coenzyme small molecule supplied as lyophilised powder. Common in research on energy metabolism and redox homeostasis.',
        description: [
          'NAD+ is a key intracellular redox coenzyme. This entry is supplied as lyophilised powder, with purity determined by HPLC.',
          'It is a small molecule rather than a peptide, so the specifications and test items are adjusted accordingly.',
          'Stability after reconstitution depends on solvent and pH; follow the preparation guidance in the documentation pack.'
        ],
        researchFocus: ['Energy metabolism', 'Redox homeostasis', 'Enzyme activity assays'],
        storage: 'Lyophilised: cool, dry, protected from light; 2–8 °C recommended. After reconstitution, follow the documentation pack.',
        appearance: 'White to off-white lyophilised powder',
        reportIds: ['RPT-NAD500-0126']
      },
      {
        id: 'ss-31',
        name: 'SS-31',
        subtitle: '50 mg · Lyophilised vial',
        category: 'energy',
        formats: ['vial'],
        specs: ['50 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-SS50-0126',
        cas: '736992-21-5',
        mw: '639.79 g/mol',
        sequence: 'D-Arg-Dmt-Lys-Phe-NH2',
        badge: '',
        featured: false,
        rank: 11,
        addedAt: '2026-07',
        status: 'published',
        summary: 'A mitochondria-targeted tetrapeptide supplied as lyophilised powder. Common in research on mitochondrial membrane potential and free radicals.',
        description: [
          'SS-31 is a tetrapeptide containing the non-natural amino acid Dmt. It targets cardiolipin on the inner mitochondrial membrane and is widely used in mitochondrial function research.',
          'Because the sequence contains a non-natural residue, mass spectrometry results should be compared against the theoretical molecular weight.',
          'This entry is supplied as a lyophilised vial only.'
        ],
        researchFocus: ['Mitochondrial membrane potential', 'Free radicals and oxidative stress', 'Energy metabolism models'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-SS50-0126']
      },
      {
        id: 'bpc-tb-blend',
        name: 'BPC-157 / TB-500 Blend',
        subtitle: '20 mg · Lyophilised vial / Pre-filled pen',
        category: 'recovery',
        formats: ['vial', 'pen'],
        specs: ['20 mg', '40 mg'],
        purity: '≥98% (HPLC)',
        batch: 'KB-BB20-0126',
        cas: 'See individual component entries',
        mw: 'See individual component entries',
        sequence: 'Blended peptide segments (see documentation pack)',
        badge: 'Blend',
        featured: false,
        rank: 12,
        addedAt: '2026-06',
        status: 'published',
        summary: 'A lyophilised blend of two peptides commonly used in tissue repair research, often used in control designs for combined dosing.',
        description: [
          'This entry is a lyophilised blend of BPC-157 and TB-500, mixed at the stated ratio before freeze-drying to simplify combined-dosing designs.',
          'The test report gives peak information for each component separately, which can be used to confirm the ratio.',
          'The same batch can also be filled into pre-filled pens.'
        ],
        researchFocus: ['Combined dosing designs', 'Tissue repair models', 'Dose ratio research'],
        storage: 'Lyophilised: cool, dry, protected from light. After reconstitution: refrigerate at 2–8 °C.',
        appearance: 'White lyophilised powder',
        reportIds: ['RPT-BB20-0126']
      },
      {
        id: 'bac-water',
        name: 'Bacteriostatic water for injection (reconstitution solvent)',
        subtitle: '3 mL / 10 mL · Consumable',
        category: 'supplies',
        formats: ['vial'],
        specs: ['3 mL', '10 mL'],
        purity: 'Sterility test passed',
        batch: 'KB-BW10-0126',
        cas: '—',
        mw: '—',
        sequence: '—',
        badge: 'Consumable',
        featured: false,
        rank: 13,
        addedAt: '2026-05',
        status: 'published',
        summary: 'Solvent for reconstituting lyophilised peptides, containing a bacteriostatic agent. Individually packed with a sterility test report.',
        description: [
          'This is bacteriostatic water for injection, used to dissolve and dilute lyophilised peptides.',
          'Confirm compatibility with your experimental system before use; if your assay is sensitive to the bacteriostatic agent, switch to a preservative-free solvent.',
          'This entry is a consumable and contains no active peptide.'
        ],
        researchFocus: ['Reconstitution of lyophilised samples', 'Solvent controls', 'Aseptic technique'],
        storage: 'Store at room temperature protected from light; follow the instructions once opened.',
        appearance: 'Colourless clear liquid',
        reportIds: ['RPT-BW10-0126']
      },
      {
        id: 'syringe-31g',
        name: 'Single-use micro syringe 1 mL · 31G',
        subtitle: 'Pack of 10 · Consumable',
        category: 'supplies',
        formats: ['vial'],
        specs: ['31G × 6 mm', '31G × 8 mm'],
        purity: 'Sterility test passed',
        batch: 'KB-SY31-0126',
        cas: '—',
        mw: '—',
        sequence: '—',
        badge: 'Consumable',
        featured: false,
        rank: 14,
        addedAt: '2026-05',
        status: 'published',
        summary: 'Ultra-fine needle micro syringe in individual sterile packaging, suitable for micro-volume work.',
        description: [
          'A 1 mL micro syringe with a fixed 31G ultra-fine needle, for drawing and transferring micro volumes.',
          'Individually sterile-packed and supplied with a sterility test report.',
          'This entry is a consumable.'
        ],
        researchFocus: ['Micro-volume handling', 'Sample aliquoting', 'Aseptic technique'],
        storage: 'Store dry at room temperature and avoid damaging the packaging.',
        appearance: 'Single-use sterile medical device (research consumable)',
        reportIds: []
      }
    ],

    /* ---------------- Test reports (placeholder) ---------------- */
    reports: [
      { id: 'RPT-BC10-0126', productId: 'bpc-157', title: 'BPC-157 10 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-BC10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-11', result: 'Purity 99.2%' },
      { id: 'RPT-BC10-0126-HM', productId: 'bpc-157', title: 'BPC-157 10 mg · Heavy metals', type: 'Heavy Metals', batch: 'KB-BC10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-11', result: 'Within specification limits' },
      { id: 'RPT-TB10-0126', productId: 'tb-500', title: 'TB-500 10 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-TB10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-10', result: 'Purity 98.6%' },
      { id: 'RPT-CU50-0126', productId: 'ghk-cu', title: 'GHK-Cu 50 mg · Purity and copper content', type: 'HPLC / ICP-MS', batch: 'KB-CU50-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-11', result: 'Purity 99.1%' },
      { id: 'RPT-MC10-0126', productId: 'mots-c', title: 'MOTS-c 10 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-MC10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-10', result: 'Purity 98.4%' },
      { id: 'RPT-CI10-0126', productId: 'cjc-ipamorelin', title: 'CJC-1295 / Ipamorelin 10 mg · Dual-component assay', type: 'HPLC', batch: 'KB-CI10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-09', result: 'Ratio consistent with label' },
      { id: 'RPT-XA10-0126', productId: 'semax', title: 'Semax 10 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-XA10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-10', result: 'Purity 98.7%' },
      { id: 'RPT-SK10-0126', productId: 'selank', title: 'Selank 10 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-SK10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-09', result: 'Purity 98.3%' },
      { id: 'RPT-KV10-0126', productId: 'kpv', title: 'KPV 10 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-KV10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-08', result: 'Purity 98.9%' },
      { id: 'RPT-EI50-0126', productId: 'epithalon', title: 'Epithalon 50 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-EI50-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-08', result: 'Purity 98.5%' },
      { id: 'RPT-NAD500-0126', productId: 'nad-plus', title: 'NAD+ 500 mg · Purity and assay', type: 'HPLC', batch: 'KB-NAD500-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-07', result: 'Purity 99.3%' },
      { id: 'RPT-SS50-0126', productId: 'ss-31', title: 'SS-31 50 mg · Purity and identity', type: 'HPLC / MS', batch: 'KB-SS50-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-07', result: 'Purity 98.2%' },
      { id: 'RPT-BB20-0126', productId: 'bpc-tb-blend', title: 'BPC-157 / TB-500 20 mg · Dual-component assay', type: 'HPLC', batch: 'KB-BB20-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-06', result: 'Ratio consistent with label' },
      { id: 'RPT-BW10-0126', productId: 'bac-water', title: 'Bacteriostatic water 10 mL · Sterility test', type: 'Sterility', batch: 'KB-BW10-0126', lab: 'Independent third-party laboratory (placeholder)', date: '2026-05', result: 'Sterility test passed' }
    ],

    inquiries: [],

    /* Admin action log (only the most recent entries are kept) */
    log: []
  };

  global.KB_DEFAULT_DATA = DEFAULT_DATA;
})(window);
