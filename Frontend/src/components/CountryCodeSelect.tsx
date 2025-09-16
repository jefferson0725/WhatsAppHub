import React, { useEffect, useMemo, useRef, useState } from 'react';

const COMMON_CODES: { code: string; label: string }[] = [
  { code: '93', label: 'Afganistán +93' },
  { code: '355', label: 'Albania +355' },
  { code: '213', label: 'Argelia +213' },
  { code: '376', label: 'Andorra +376' },
  { code: '54', label: 'Argentina +54' },
  { code: '374', label: 'Armenia +374' },
  { code: '61', label: 'Australia +61' },
  { code: '43', label: 'Austria +43' },
  { code: '994', label: 'Azerbaiyán +994' },
  { code: '973', label: 'Baréin +973' },
  { code: '32', label: 'Bélgica +32' },
  { code: '501', label: 'Belice +501' },
  { code: '229', label: 'Benín +229' },
  { code: '591', label: 'Bolivia +591' },
  { code: '387', label: 'Bosnia y Herzegovina +387' },
  { code: '267', label: 'Botsuana +267' },
  { code: '55', label: 'Brasil +55' },
  { code: '975', label: 'Bután +975' },
  { code: '359', label: 'Bulgaria +359' },
  { code: '226', label: 'Burkina Faso +226' },
  { code: '257', label: 'Burundi +257' },
  { code: '855', label: 'Camboya +855' },
  { code: '237', label: 'Camerún +237' },
  { code: '1', label: 'Canadá +1' },
  { code: '238', label: 'Cabo Verde +238' },
  { code: '236', label: 'República Centroafricana +236' },
  { code: '56', label: 'Chile +56' },
  { code: '57', label: 'Colombia +57' },
  { code: '269', label: 'Comoras +269' },
  { code: '242', label: 'Congo +242' },
  { code: '243', label: 'República Democrática del Congo +243' },
  { code: '506', label: 'Costa Rica +506' },
  { code: '385', label: 'Croacia +385' },
  { code: '53', label: 'Cuba +53' },
  { code: '357', label: 'Chipre +357' },
  { code: '420', label: 'República Checa +420' },
  { code: '45', label: 'Dinamarca +45' },
  { code: '253', label: 'Yibuti +253' },
  { code: '1767', label: 'Dominica +1767' },
  { code: '1', label: 'República Dominicana +1' },
  { code: '593', label: 'Ecuador +593' },
  { code: '20', label: 'Egipto +20' },
  { code: '503', label: 'El Salvador +503' },
  { code: '240', label: 'Guinea Ecuatorial +240' },
  { code: '291', label: 'Eritrea +291' },
  { code: '372', label: 'Estonia +372' },
  { code: '251', label: 'Etiopía +251' },
  { code: '500', label: 'Islas Feroe +500' },
  { code: '298', label: 'Islas Feroe (Dinamarca) +298' },
  { code: '354', label: 'Islandia +354' },
  { code: '34', label: 'España +34' },
  { code: '39', label: 'Italia +39' },
  { code: '358', label: 'Finlandia +358' },
  { code: '33', label: 'Francia +33' },
  { code: '241', label: 'Gabón +241' },
  { code: '220', label: 'Gambia +220' },
  { code: '995', label: 'Georgia +995' },
  { code: '49', label: 'Alemania +49' },
  { code: '233', label: 'Ghana +233' },
  { code: '350', label: 'Gibraltar +350' },
  { code: '30', label: 'Grecia +30' },
  { code: '299', label: 'Groenlandia +299' },
  { code: '502', label: 'Guatemala +502' },
  { code: '224', label: 'Guinea +224' },
  { code: '245', label: 'Guinea-Bisáu +245' },
  { code: '592', label: 'Guyana +592' },
  { code: '509', label: 'Haití +509' },
  { code: '504', label: 'Honduras +504' },
  { code: '36', label: 'Hungría +36' },
  { code: '62', label: 'Indonesia +62' },
  { code: '353', label: 'Irlanda +353' },
  { code: '972', label: 'Israel +972' },
  { code: '91', label: 'India +91' },
  { code: '44', label: 'Reino Unido +44' },
  { code: '62', label: 'Indonesia +62' },
  { code: '64', label: 'Nueva Zelanda +64' },
  { code: '98', label: 'Irán +98' },
  { code: '964', label: 'Irak +964' },
  { code: '353', label: 'Irlanda +353' },
  { code: '39', label: 'Italia +39' },
  { code: '81', label: 'Japón +81' },
  { code: '962', label: 'Jordania +962' },
  { code: '7', label: 'Kazajistán/Rusia +7' },
  { code: '254', label: 'Kenia +254' },
  { code: '383', label: 'Kosovo +383' },
  { code: '965', label: 'Kuwait +965' },
  { code: '996', label: 'Kirguistán +996' },
  { code: '856', label: 'Laos +856' },
  { code: '371', label: 'Letonia +371' },
  { code: '961', label: 'Líbano +961' },
  { code: '266', label: 'Lesoto +266' },
  { code: '231', label: 'Liberia +231' },
  { code: '218', label: 'Libia +218' },
  { code: '423', label: 'Liechtenstein +423' },
  { code: '370', label: 'Lituania +370' },
  { code: '352', label: 'Luxemburgo +352' },
  { code: '853', label: 'Macau +853' },
  { code: '389', label: 'Macedonia del Norte +389' },
  { code: '261', label: 'Madagascar +261' },
  { code: '265', label: 'Malaui +265' },
  { code: '60', label: 'Malasia +60' },
  { code: '960', label: 'Maldivas +960' },
  { code: '223', label: 'Malí +223' },
  { code: '356', label: 'Malta +356' },
  { code: '222', label: 'Mauritania +222' },
  { code: '230', label: 'Mauricio +230' },
  { code: '52', label: 'México +52' },
  { code: '373', label: 'Moldavia +373' },
  { code: '377', label: 'Mónaco +377' },
  { code: '976', label: 'Mongolia +976' },
  { code: '382', label: 'Montenegro +382' },
  { code: '212', label: 'Marruecos +212' },
  { code: '258', label: 'Mozambique +258' },
  { code: '95', label: 'Myanmar +95' },
  { code: '264', label: 'Namibia +264' },
  { code: '674', label: 'Nauru +674' },
  { code: '977', label: 'Nepal +977' },
  { code: '31', label: 'Países Bajos +31' },
  { code: '687', label: 'Nueva Caledonia +687' },
  { code: '64', label: 'Nueva Zelanda +64' },
  { code: '505', label: 'Nicaragua +505' },
  { code: '227', label: 'Níger +227' },
  { code: '234', label: 'Nigeria +234' },
  { code: '850', label: 'Corea del Norte +850' },
  { code: '47', label: 'Noruega +47' },
  { code: '968', label: 'Omán +968' },
  { code: '92', label: 'Pakistán +92' },
  { code: '970', label: 'Palestina +970' },
  { code: '507', label: 'Panamá +507' },
  { code: '675', label: 'Papúa Nueva Guinea +675' },
  { code: '595', label: 'Paraguay +595' },
  { code: '51', label: 'Perú +51' },
  { code: '63', label: 'Filipinas +63' },
  { code: '48', label: 'Polonia +48' },
  { code: '351', label: 'Portugal +351' },
  { code: '1', label: 'Puerto Rico +1' },
  { code: '974', label: 'Qatar +974' },
  { code: '262', label: 'Reunión +262' },
  { code: '40', label: 'Rumanía +40' },
  { code: '7', label: 'Rusia +7' },
  { code: '250', label: 'Ruanda +250' },
  { code: '290', label: 'Santa Elena +290' },
  { code: '1869', label: 'San Cristóbal y Nieves +1869' },
  { code: '1758', label: 'Santa Lucía +1758' },
  { code: '508', label: 'San Pedro y Miquelón +508' },
  { code: '1784', label: 'San Vicente y las Granadinas +1784' },
  { code: '685', label: 'Samoa +685' },
  { code: '378', label: 'San Marino +378' },
  { code: '239', label: 'Santo Tomé y Príncipe +239' },
  { code: '966', label: 'Arabia Saudita +966' },
  { code: '221', label: 'Senegal +221' },
  { code: '381', label: 'Serbia +381' },
  { code: '248', label: 'Seychelles +248' },
  { code: '232', label: 'Sierra Leona +232' },
  { code: '65', label: 'Singapur +65' },
  { code: '421', label: 'Eslovaquia +421' },
  { code: '386', label: 'Eslovenia +386' },
  { code: '677', label: 'Islas Solomon +677' },
  { code: '252', label: 'Somalia +252' },
  { code: '27', label: 'Sudáfrica +27' },
  { code: '211', label: 'Sudán del Sur +211' },
  { code: '249', label: 'Sudán +249' },
  { code: '597', label: 'Surinam +597' },
  { code: '268', label: 'Esuatini +268' },
  { code: '46', label: 'Suecia +46' },
  { code: '41', label: 'Suiza +41' },
  { code: '963', label: 'Siria +963' },
  { code: '886', label: 'Taiwán +886' },
  { code: '992', label: 'Tayikistán +992' },
  { code: '255', label: 'Tanzania +255' },
  { code: '66', label: 'Tailandia +66' },
  { code: '670', label: 'Timor Oriental +670' },
  { code: '228', label: 'Togo +228' },
  { code: '690', label: 'Tokelau +690' },
  { code: '676', label: 'Tonga +676' },
  { code: '1868', label: 'Trinidad y Tobago +1868' },
  { code: '216', label: 'Túnez +216' },
  { code: '90', label: 'Turquía +90' },
  { code: '993', label: 'Turkmenistán +993' },
  { code: '688', label: 'Tuvalu +688' },
  { code: '256', label: 'Uganda +256' },
  { code: '380', label: 'Ucrania +380' },
  { code: '971', label: 'Emiratos Árabes Unidos +971' },
  { code: '44', label: 'Reino Unido +44' },
  { code: '1', label: 'Estados Unidos +1' },
  { code: '598', label: 'Uruguay +598' },
  { code: '998', label: 'Uzbekistán +998' },
  { code: '678', label: 'Vanuatu +678' },
  { code: '58', label: 'Venezuela +58' },
  { code: '84', label: 'Vietnam +84' },
  { code: '681', label: 'Wallis y Futuna +681' },
  { code: '212', label: 'Sáhara Occidental +212' }
];

interface Props {
  value?: string;
  onChange: (value?: string) => void;
  placeholder?: string;
}

export const CountryCodeSelect: React.FC<Props> = ({ value, onChange, placeholder = 'Código país' }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const liveRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Focus input when dropdown opens
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Close on click outside
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!wrapperRef.current) return;
      if (e.target instanceof Node && wrapperRef.current.contains(e.target)) return;
      setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  // Use immediate query to filter so the list updates while typing
  const cleanedQuery = query.trim().toLowerCase();

  // Order by relevance and recompute on every render to ensure live updates
  // 1) exact code match
  // 2) code startsWith query
  // 3) label startsWith query
  // 4) label includes query
  const filtered = (() => {
    if (!cleanedQuery) return COMMON_CODES;
    const exact: typeof COMMON_CODES = [];
    const codeStarts: typeof COMMON_CODES = [];
    const labelStarts: typeof COMMON_CODES = [];
    const includes: typeof COMMON_CODES = [];

    for (const c of COMMON_CODES) {
      const code = c.code.toLowerCase();
      const label = c.label.toLowerCase();
      if (code === cleanedQuery) exact.push(c);
      else if (code.startsWith(cleanedQuery)) codeStarts.push(c);
      else if (label.startsWith(cleanedQuery)) labelStarts.push(c);
      else if (label.includes(cleanedQuery)) includes.push(c);
    }

    return [...exact, ...codeStarts, ...labelStarts, ...includes];
  })();

  // find label for current value
  const selectedLabel = value ? (COMMON_CODES.find(c => c.code === value)?.label ?? value) : undefined;

  return (
    <div className="min-w-[140px] relative" ref={wrapperRef}>
      <button
        type="button"
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((s) => !s)}
      >
        <span className="line-clamp-1">{selectedLabel ?? placeholder}</span>
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 9l6 6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 max-h-72 w-full overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md">
          <div className="px-3 py-2">
            <label htmlFor="country-search" className="sr-only">Buscar país o código</label>
            <input
              id="country-search"
              ref={inputRef}
              type="text"
              aria-label="Buscar país o código"
              aria-describedby="country-search-help"
              className="w-full px-2 py-1 border rounded bg-white text-sm"
              placeholder="Buscar país o código..."
              value={query}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                setOpen(true);

                // If the user types a literal country code (e.g. '57' or '+57'),
                // auto-select the country when there's an exact match.
                const digits = v.replace(/\D/g, '');
                if (digits) {
                  const exact = COMMON_CODES.find(c => c.code === digits);
                  if (exact) {
                    onChange(exact.code);
                    setOpen(false);
                  }
                }
              }}
            />
            <div id="country-search-help" className="sr-only">Escribe el nombre del país o su prefijo telefónico.</div>
            <div ref={liveRef} role="status" aria-live="polite" className="sr-only">
              {filtered.length} resultados
            </div>
          </div>

          <div className="max-h-56 overflow-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-sm text-muted-foreground">No se encontraron resultados</div>
            ) : (
              filtered.map(c => (
                <button
                  key={c.code}
                  type="button"
                  className="relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-3 pr-2 text-sm text-left hover:bg-accent hover:text-accent-foreground"
                  onClick={() => {
                    onChange(c.code);
                    setOpen(false);
                  }}
                >
                  {c.label}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CountryCodeSelect;
