import RuntimeVersion from './RuntimeVersion';

const SOURCES = [
  ['OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
  ['Wikimedia Commons', 'https://commons.wikimedia.org'],
  ['Open-Meteo', 'https://open-meteo.com'],
];

export default function AppFooter({
  pages,
}: {
  readonly pages: ReadonlyArray<{ label: string; open: () => void }>;
}) {
  return (
    <footer className="app-footer">
      <div className="app-footer-inner">
        <div>
          <strong>AI Travel Planner</strong>
          <p>Lên lịch đi chơi Sài Gòn cùng nhóm, đúng giờ và đúng ngân sách.</p>
        </div>
        <nav aria-label="Các trang">
          <h2>Khám phá</h2>
          <ul>
            {pages.map(({ label, open }) => (
              <li key={label}>
                <button type="button" onClick={open}>
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2>Nguồn dữ liệu</h2>
          <ul>
            {SOURCES.map(([name, url]) => (
              <li key={name}>
                <a href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <RuntimeVersion />
    </footer>
  );
}
