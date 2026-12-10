# Revizie texte — QA în 10 pași

Data: 10 decembrie 2026. Domeniu: Home, Puzzle, Coaching de grup și exercițiul de supraviețuire, în română și engleză.

| Pas | Verificare | Rezultat și dovadă |
| --- | --- | --- |
| 1 | Texte fără slogane | Eliminate mesajele de tip „Un loc pentru a fi împreună”, „Fără cont”, „pe orice dispozitiv”, subtitlurile promoționale și secțiunile repetitive. Revizuite inclusiv înscrierea, panourile din joc și rezultatele. |
| 2 | Formulări clare în RO și EN | Descrierile spun ce face utilizatorul. Confirmările explică pierderea progresului. Corectate două mesaje englezești care afișau numele variabilei `activeRoom`; eliminată limita veche și greșită de 20 de jucători. |
| 3 | Integritatea exercițiului | Comparație JSON cu versiunea anterioară: scenariul, ipotezele și toate cele 15 obiecte, inclusiv cantitățile, sunt identice. Cheia și codul de punctare nu au fost modificate. |
| 4 | TypeScript și build | `npm run build` a trecut. Pagina Puzzle păstrează crearea, înscrierea și galeria; secțiunile promoționale au fost eliminate. |
| 5 | Afișare pe telefon și desktop | 30 de combinații: 5 pagini × 2 limbi × 3 lățimi (320, 390 și 1440 px). Fără depășire orizontală. Capturi inspectate pentru Home, Puzzle, Coaching și înscriere. |
| 6 | Navigare și accesibilitate de bază | În aceleași 30 de cazuri: un singur titlu principal, câmpuri vizibile etichetate, selectarea corectă a limbii și navigare cu tastatura. Fără erori JavaScript. Nu reprezintă un audit WCAG complet. |
| 7 | Flux complet Puzzle | Testul în browser a trecut: alegerea imaginii, creare, invitație privată, telefon separat, plasare cu tastatura, finalizare, refresh și reluare cu același grup. |
| 8 | Fotografii și clasament Puzzle | Testele în browser au trecut: fotografii portret/peisaj, înlocuire și ștergere, recuperare după refresh; 25 de jucători și facilitator, egalități în clasament, RO/EN și ecrane mici. |
| 9 | Flux complet supraviețuire | 144 de verificări API, două reporniri ale procesului și test în browser cu facilitator + trei participanți. Verificate echipele, schimbarea reprezentantului, consensul, revenirea după întreruperea conexiunii, diferența dintre ceasurile dispozitivelor, rezultatele private și exportul CSV. |
| 10 | Permisiuni și pregătirea publicării | Suitele de securitate și protocol au trecut. Ilustrația de coaching a fost mutată în `/illustrations/`, în afara catalogului de puzzle-uri. Cazul S10 din verificarea automată identificase corect acest fișier ca imagine neînregistrată; regulile auditului au fost păstrate. Referințele către noul fișier și diferențele Git au fost verificate. |

Comenzi rulate: `npm run build`, `npm run test:survival`, `npm run test:security`, `npm run test:protocol`, `npm run test:e2e`, `git diff --check`. Verificarea completă a catalogului și celelalte etape de release se rulează suplimentar în GitHub Actions pe copia completă a repository-ului.
