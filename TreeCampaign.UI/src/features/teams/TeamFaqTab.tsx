import { useOutletContext } from "react-router-dom";
import ProgressPie from "../../components/ProgressPie";
import { apiUrl } from "../../shared/api/client";
import type { TeamScreenContext } from "./TeamScreen";

const MOBILEPAY_URL = "https://qr.mobilepay.dk/box/e4066a6e-50ef-4390-b4d3-d7306ca0854a/pay-in";
const DEFAULT_PRICE_PER_TREE = 40;

export default function TeamFaqTab() {
  const { progress, campaign } = useOutletContext<TeamScreenContext>();
  const pricePerTree = campaign?.pricePerTree ?? DEFAULT_PRICE_PER_TREE;

  const faq = [
    {
      question: "Hvordan får jeg hjælp med appen eller min rute?",
      answer:
        <>Ring til Arne på <a href="tel:+4553674848" className="text-blue-500 font-bold text-lg">53 67 48 48</a> eller Lasse på <a href="tel:+4522287977" className="text-blue-500 font-bold text-lg">22 28 79 77</a></>,
    },
    {
      question: "Hvad koster det at få hentet et træ?",
      answer: `Prisen er ${pricePerTree} kr per træ.`,
    },    
    {
      question: "Er der fælles afslutning?",
      answer: "Ja, der er fælles afslutning kl. 16:00."
    },
    {
      question: "Der ligger et juletræ mellem to husnumre på den vej vi samler ind på. Skal vi tage det med?",
      answer: <>Ja tak, men send gerne en SMS til Lasse på <a href="tel:+4522287977" className="text-blue-500 font-bold text-lg">22 28 79 77</a> med adresse, husnummer og indsamling hold nummer/navn.</>
    },
    {
      question: "Hvad er et Usynligt Juletræ?",
      answer: 
        `Nogle borgere har ikke et juletræ, men vil gerne støtte spejderne. De yngre spejdere mimer gerne at vi henter et stort usynligt juletræ, og modtager stadig gerne ${pricePerTree} kr.`
    },
    {
      question: "Må jeg samle ind på den vej jeg bor på, hvis dette ikke er i vores eller andre spejder indsamling område, hvordan skal de betale for dem?",
      answer: "Ja det må du gerne, det indsamlede beløb overføres på MobilePay til 8548CB (brug QR-koden her på siden)"
    },
    {
      question: "Hvordan kan en kunde betale på dagen?",
      answer:
        "Tag imod kontanter eller lad dem betale direkte via MobilePay til 8548CB (brug QR-koden her på siden).",
    },
    {
      question: "Hvad gør jeg, hvis jeg modtager kontanter?",
      answer:
        "Tæl pengene op, overfør det samlede beløb via MobilePay til 8548CB (brug QR-koden her på siden), og tag kontanterne med hjem.",
    },
    {
      question: "Kan jeg få rettet noget på ruten til næste år?",
      answer: <>Ja, vi vil gerne vide det, hvis en vej er for lille til din trailer, hvis det var smartere at tage vejen i modsat retning, eller du har andet input til ruteplanlægningen. Udfyld formularen <a href="https://forms.gle/TDnd5jqT6Z2PiKncA" className="text-blue-500 font-bold text-lg">her</a>.</>,
    },
    {
      question: "Hvordan kan jeg komme med feedback til juletræsindsamlingen?",
      answer: <>Vi vil gerne høre din feedback, både ris og ros. Udfyld formularen <a href="https://forms.gle/9dvt5WjyS8u6B8p97" className="text-blue-500 font-bold text-lg">her</a>.</>,
    }
  ];

  const progressParts = progress && [
    { title: "Opsamlet", amount: progress.collected, color: "#16a34a" },
    { title: "Fejlet", amount: progress.unresolved, color: "#dc2626" },
    { title: "Tildelt", amount: progress.assigned, color: "#2563eb" },
    { title: "Mangler", amount: progress.unassigned, color: "#ffffff" },
    { title: "Ekstra", amount: progress.extra, color: "#f59e0b" },
  ];

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <h3 className="text-lg font-medium mb-2">MobilePay QR-Kode</h3>
        <div className="flex flex-col items-center gap-2">
          <a href={MOBILEPAY_URL} target="_blank" rel="noopener noreferrer">
            <img
              src={apiUrl("/mobilepay_day.png")}
              alt="MobilePay QR-kode"
              className="h-48 w-48 max-w-full"
            />
          </a>
          <p className="text-sm text-gray-600 text-center">
            Scan QR-koden med MobilePay - er du på mobilen, kan du trykke på
            koden for at åbne MobilePay.
          </p>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-medium mb-2">Spørgsmål og svar</h3>
        <dl className="flex flex-col gap-3">
          {faq.map((item) => (
            <div key={item.question}>
              <dt className="font-medium">{item.question}</dt>
              <dd className="text-sm text-gray-700">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </div>

      {progressParts && progress && progress.total > 0 && (
        <div>
          <h3 className="text-lg font-medium mb-2">Status</h3>
          <div className="flex flex-col items-center gap-3">
            {/* Slice labels in ProgressPie sit at a fixed 80px radius, so keep the pie at ~224px. */}
            <div className="w-56">
              <ProgressPie parts={progressParts} total={progress.total} />
            </div>
            <ul className="text-sm flex flex-wrap justify-center gap-x-4 gap-y-1">
              {progressParts.map((p) => (
                <li key={p.title} className="flex items-center gap-2">
                  <span
                    className="inline-block w-3 h-3 rounded-sm border border-gray-500"
                    style={{ backgroundColor: p.color }}
                  />
                  {p.title}: {p.amount}
                </li>
              ))}
              <li className="font-medium">I alt: {progress.total}</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
