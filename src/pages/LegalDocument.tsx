import { Link } from 'react-router-dom';
import Header from '@/components/Header';
import { useLanguage } from '@/contexts/LanguageContext';
import { privacyEn, privacySq, termsEn, termsSq, type LegalDocument as LegalCopy } from '@/content/legal';

const documents = {
  terms: { en: termsEn, sq: termsSq },
  privacy: { en: privacyEn, sq: privacySq },
};

const LegalDocumentPage = ({ kind }: { kind: 'terms' | 'privacy' }) => {
  const { language } = useLanguage();
  const copy: LegalCopy = documents[kind][language];
  const other = kind === 'terms' ? '/privacy' : '/terms';
  const otherLabel = kind === 'terms'
    ? (language === 'sq' ? 'Njoftimi i Privatësisë' : 'Privacy Notice')
    : (language === 'sq' ? 'Kushtet e Përdorimit' : 'Terms of Use');

  return (
    <div className="min-h-screen bg-secondary">
      <Header />
      <article className="container mx-auto max-w-3xl px-4 py-8">
        <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Auto Shabani</p>
        <h1 className="mt-2 font-serif text-3xl text-foreground">{copy.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {language === 'sq' ? 'Versioni' : 'Version'}: {copy.updated}
        </p>
        <p className="mt-6 text-base leading-7 text-foreground">{copy.intro}</p>
        <div className="mt-8 space-y-8">
          {copy.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-lg font-semibold text-foreground">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 48)} className="mt-3 text-sm leading-7 text-muted-foreground">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
        <p className="mt-10 text-sm">
          <Link to={other} className="underline underline-offset-4">{otherLabel}</Link>
        </p>
      </article>
    </div>
  );
};

export default LegalDocumentPage;
