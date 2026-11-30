import type { Dictionary } from './en';

const hi: Dictionary = {
  meta: { title: 'अंतर्राष्ट्रीयकरण', description: 'FurnitureOps लैब कैटलॉग अंग्रेज़ी, हिन्दी और फ़्रेंच में।' },
  eyebrow: 'अंतर्राष्ट्रीयकरण डेमो',
  title: 'टिकाऊ फ़र्नीचर, सच्चा स्टॉक',
  intro:
    'यह पेज App Router के [lang] सेगमेंट से हर भाषा के लिए अलग रेंडर होता है। भाषा URL से तय होती है, या /lab/i18n खोलने पर आपके ब्राउज़र की Accept-Language सेटिंग से।',
  language: 'भाषा',
  featured: 'चुनिंदा फ़र्नीचर',
  inStock: 'स्टॉक में',
  soldOut: 'बिक गया',
  lastN: 'सिर्फ़ {n} बचे हैं',
  listed: '{date} को जोड़ा गया',
  pieces: { one: '{n} वस्तु', other: '{n} वस्तुएँ' },
  categories: {
    seating: 'सोफ़ा और कुर्सियाँ',
    tables: 'मेज़ें',
    lighting: 'रोशनी',
    storage: 'भंडारण',
    beds: 'पलंग',
    decor: 'सजावट',
  },
  howTitle: 'यह कैसे काम करता है',
  how: [
    'हर भाषा का पेज पहले से बना स्थिर (static) पेज है (generateStaticParams)।',
    'टेक्स्ट सर्वर पर हर भाषा की डिक्शनरी से आता है, इसलिए ब्राउज़र तक सिर्फ़ एक भाषा पहुँचती है।',
    'कीमतें, तारीखें और बहुवचन चुनी गई भाषा के लिए Intl API से फ़ॉर्मैट होते हैं।',
  ],
  back: 'लैब पर वापस जाएँ',
};

export default hi;
