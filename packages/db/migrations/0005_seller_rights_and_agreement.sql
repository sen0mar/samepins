-- What the app may do with the tables of 0004_sellers.sql. No DELETE: a seller goes with their
-- profile, and an event we forget could be applied twice.
GRANT SELECT, INSERT, UPDATE ON app.seller_accounts TO rti_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON app.stripe_events TO rti_app;
--> statement-breakpoint
-- The first seller agreement, a draft until a lawyer has read it (build step 9.6), like the texts of
-- 0003_legal_drafts.sql. Rows are never changed: any other wording is a new version.
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('seller_agreement', 1, 'en', $text$This agreement is between you, the seller, and Omar Senhaji Malih, a private person in France who builds and runs Samepins (samepins.com). The Terms apply too.

Samepins is being built. For now, selling runs in Stripe’s test mode: no real money moves, so never give Stripe your real documents or bank details there. Before sales open, we’ll publish a new version and ask you to accept it.

## Who can sell

- You are 18 or older.
- You sell as a private person, not as a business.
- You have a Stripe account in your own name, in a country of the European Economic Area. Stripe checks who you are.

## What you promise about your guides

- You took the trip yourself.
- The photos are yours, and the people who can be recognised in them agreed.
- The places, prices and dates are right, as far as you know.
- Nothing in them is illegal or copied from someone else.

## What you allow us to do

You keep your rights to your guides. You allow us to show and sell them on Samepins, to make smaller or blurred copies for previews, and to let buyers read and keep the version they bought.

You can take a guide off sale at any time. People who already bought it keep it, even if you close your account. If a photo shows you or someone else who can be recognised, we remove it on request.

## Money

- You choose a price from €5 to €50, with VAT included.
- We keep 20% of the price without VAT.
- Buyers pay you directly, through Stripe. You pay Stripe’s fees, refunds, and the costs when a buyer disputes a payment with their bank.
- We take care of the VAT on each sale.
- Stripe pays you out to your bank account.
- Once a year, we send you a summary of your sales. What you earn may be taxable: declaring it is up to you.

Sales are final, except if a guide isn’t as described. In that case we can refund the buyer from your Stripe balance.

## Changes and suspension

We tell you by email at least 15 days before we change this agreement. If we suspend your sales or remove a guide, we tell you why by email, and you can answer us to contest it.

## Law and contact

French law applies. If you live in another country of the European Union, you also keep the protection the law of your country gives you.

Questions or complaints: sen0mar@outlook.com.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('seller_agreement', 1, 'es', $text$Este contrato es entre tú, que vendes, y Omar Senhaji Malih, una persona particular en Francia que crea y gestiona Samepins (samepins.com). También se aplican las Condiciones.

Samepins está en construcción. Por ahora, la venta funciona en el modo de prueba de Stripe: no se mueve dinero real, así que nunca des ahí a Stripe tus documentos ni tus datos bancarios reales. Antes de abrir las ventas, publicaremos una versión nueva y te pediremos que la aceptes.

## Quién puede vender

- Tienes 18 años o más.
- Vendes como persona particular, no como empresa.
- Tienes una cuenta de Stripe a tu nombre, en un país del Espacio Económico Europeo. Stripe comprueba quién eres.

## Lo que prometes sobre tus guías

- Hiciste el viaje tú.
- Las fotos son tuyas, y las personas que se pueden reconocer en ellas están de acuerdo.
- Los lugares, los precios y las fechas son correctos, hasta donde sabes.
- No contienen nada ilegal ni copiado de otra persona.

## Lo que nos permites hacer

Conservas los derechos sobre tus guías. Nos permites mostrarlas y venderlas en Samepins, hacer copias más pequeñas o borrosas para las vistas previas, y dejar que quienes las compran lean y conserven la versión que compraron.

Puedes retirar una guía de la venta en cualquier momento. Quienes ya la compraron la conservan, aunque cierres tu cuenta. Si en una foto se te reconoce a ti o a otra persona, la quitamos si nos lo piden.

## Dinero

- Eliges un precio de 5 € a 50 €, con el IVA incluido.
- Nos quedamos con el 20 % del precio sin IVA.
- Quienes compran te pagan directamente a ti, a través de Stripe. Tú pagas las comisiones de Stripe, los reembolsos y los costes cuando alguien reclama un pago a su banco.
- Nosotros nos ocupamos del IVA de cada venta.
- Stripe te ingresa el dinero en tu cuenta bancaria.
- Una vez al año te enviamos un resumen de tus ventas. Lo que ganas puede tributar: declararlo es cosa tuya.

Las ventas son definitivas, salvo si una guía no se corresponde con su descripción. En ese caso podemos devolver el dinero desde tu saldo de Stripe.

## Cambios y suspensión

Te avisamos por correo al menos 15 días antes de cambiar este contrato. Si suspendemos tus ventas o retiramos una guía, te decimos por qué por correo y puedes respondernos para oponerte.

## Ley y contacto

Se aplica la ley francesa. Si vives en otro país de la Unión Europea, conservas también la protección que te da la ley de tu país.

Preguntas o reclamaciones: sen0mar@outlook.com.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('seller_agreement', 1, 'it', $text$Questo contratto è tra te, che vendi, e Omar Senhaji Malih, una persona privata in Francia che crea e gestisce Samepins (samepins.com). Valgono anche i Termini.

Samepins è in costruzione. Per ora la vendita funziona nella modalità di prova di Stripe: non si muove denaro vero, quindi lì non dare mai a Stripe i tuoi documenti o i tuoi dati bancari veri. Prima di aprire le vendite pubblicheremo una nuova versione e ti chiederemo di accettarla.

## Chi può vendere

- Hai almeno 18 anni.
- Vendi come persona privata, non come impresa.
- Hai un account Stripe a tuo nome, in un paese dello Spazio economico europeo. Stripe verifica chi sei.

## Cosa prometti sulle tue guide

- Hai fatto tu il viaggio.
- Le foto sono tue, e le persone riconoscibili sono d’accordo.
- I luoghi, i prezzi e le date sono corretti, per quanto ne sai.
- Non contengono nulla di illegale o copiato da altri.

## Cosa ci permetti di fare

I diritti sulle tue guide restano tuoi. Ci permetti di mostrarle e venderle su Samepins, di farne copie più piccole o sfocate per le anteprime e di lasciare che chi le compra legga e conservi la versione comprata.

Puoi togliere una guida dalla vendita in qualsiasi momento. Chi l’ha già comprata la conserva, anche se chiudi il tuo account. Se in una foto sei riconoscibile tu o un’altra persona, la togliamo su richiesta.

## Denaro

- Scegli un prezzo da 5 € a 50 €, IVA inclusa.
- Tratteniamo il 20% del prezzo senza IVA.
- Chi compra paga direttamente te, tramite Stripe. Sono a tuo carico le commissioni di Stripe, i rimborsi e i costi quando qualcuno contesta un pagamento alla sua banca.
- All’IVA di ogni vendita pensiamo noi.
- Stripe versa il denaro sul tuo conto bancario.
- Una volta all’anno ti mandiamo un riepilogo delle vendite. Quello che guadagni può essere tassato: dichiararlo spetta a te.

Le vendite sono definitive, tranne se una guida non corrisponde alla descrizione. In quel caso possiamo rimborsare chi ha comprato dal tuo saldo Stripe.

## Modifiche e sospensione

Ti avvisiamo per email almeno 15 giorni prima di modificare questo contratto. Se sospendiamo le tue vendite o togliamo una guida, ti diciamo perché per email e puoi risponderci per contestarlo.

## Legge e contatti

Si applica la legge francese. Se vivi in un altro paese dell’Unione europea, conservi anche la tutela che ti dà la legge del tuo paese.

Domande o reclami: sen0mar@outlook.com.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('seller_agreement', 1, 'fr', $text$Ce contrat est conclu entre vous, qui vendez, et Omar Senhaji Malih, un particulier en France qui crée et gère Samepins (samepins.com). Les Conditions s’appliquent aussi.

Samepins est en construction. Pour l’instant, la vente fonctionne en mode test de Stripe : aucun argent réel ne circule, alors n’y donnez jamais à Stripe vos vrais documents ni vos vraies coordonnées bancaires. Avant l’ouverture des ventes, nous publierons une nouvelle version et vous demanderons de l’accepter.

## Qui peut vendre

- Vous avez 18 ans ou plus.
- Vous vendez en tant que particulier, pas en tant qu’entreprise.
- Vous avez un compte Stripe à votre nom, dans un pays de l’Espace économique européen. Stripe vérifie votre identité.

## Ce que vous promettez sur vos guides

- Vous avez fait le voyage vous-même.
- Les photos sont à vous, et les personnes reconnaissables sont d’accord.
- Les lieux, les prix et les dates sont exacts, à votre connaissance.
- Ils ne contiennent rien d’illégal ni de copié sur quelqu’un d’autre.

## Ce que vous nous autorisez à faire

Vous gardez vos droits sur vos guides. Vous nous autorisez à les montrer et à les vendre sur Samepins, à en faire des copies plus petites ou floutées pour les aperçus, et à laisser les acheteurs lire et garder la version qu’ils ont achetée.

Vous pouvez retirer un guide de la vente à tout moment. Les personnes qui l’ont déjà acheté le gardent, même si vous fermez votre compte. Si une photo permet de vous reconnaître, vous ou quelqu’un d’autre, nous la retirons sur demande.

## Argent

- Vous choisissez un prix de 5 € à 50 €, TVA comprise.
- Nous gardons 20 % du prix hors TVA.
- Les acheteurs vous paient directement, par Stripe. Les frais de Stripe, les remboursements et les coûts quand quelqu’un conteste un paiement auprès de sa banque sont à votre charge.
- Nous nous occupons de la TVA de chaque vente.
- Stripe verse l’argent sur votre compte bancaire.
- Une fois par an, nous vous envoyons un récapitulatif de vos ventes. Ce que vous gagnez peut être imposable : c’est à vous de le déclarer.

Les ventes sont définitives, sauf si un guide ne correspond pas à sa description. Dans ce cas, nous pouvons rembourser l’acheteur depuis votre solde Stripe.

## Changements et suspension

Nous vous prévenons par e-mail au moins 15 jours avant de changer ce contrat. Si nous suspendons vos ventes ou retirons un guide, nous vous disons pourquoi par e-mail, et vous pouvez nous répondre pour le contester.

## Loi et contact

La loi française s’applique. Si vous vivez dans un autre pays de l’Union européenne, vous gardez aussi la protection que vous donne la loi de votre pays.

Questions ou réclamations : sen0mar@outlook.com.$text$);
--> statement-breakpoint
-- The privacy policy, version 2: what we keep about a seller, and Stripe. The rest is version 1.
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 2, 'en', $text$Omar Senhaji Malih, a private person in France, is responsible for your data on Samepins (samepins.com). Write to sen0mar@outlook.com about anything on this page.

## What we keep, and why

- Your name, email address, language, and the date you accepted the Terms: to give you the account you asked for (our contract with you).
- Your password, only as a hash: a code that lets us check it but not read it.
- If you sell: your date of birth, to check that you are 18 or older; the country you live in; the date you accepted the seller agreement; and the number of your Stripe account and whether it can take payments (our contract with you).
- Your sessions: when you signed in, and the type of browser you used. A session ends after 30 days without a visit.
- Counters of attempts to sign in, made from your email and network address in a form we can’t read back: to stop people who guess passwords (our legitimate interest in keeping accounts safe).
- Technical logs of requests, with your account number but without your name, email or IP address: to find faults (our legitimate interest in a site that works).

We don’t sell your data, show ads, or follow you on other sites.

## Who helps us

- Amazon Web Services: servers, database and backups in Ireland, delivery of the pages, and our emails.
- Stripe, only if you sell: checks who you are and pays you. We give it the number of your account here and your country. You give it your other details on its own pages, under its own privacy policy, and we don’t copy them to Samepins.
- Cloudflare (Turnstile): checks that a person, not a robot, fills in the sign-in forms. It sees your IP address and details of your browser.
- Have I Been Pwned: tells us if a password was in a known leak. It only gets the first 5 characters of a hash, never your password or your email.
- Sentry (in the EU) and Grafana Cloud: reports of errors and technical logs, without your name or email.

Some of these companies are American. When data leaves the European Union, it is under the EU-US Data Privacy Framework or the European Commission’s standard contracts.

## How long

- Your account: until you ask us to delete it.
- Technical logs: 14 days.
- Backups: about 30 days, so deleted data disappears from them after that.

## Cookies

We only use what the site needs, so there is no cookie banner: a cookie that keeps you signed in, one that remembers for an hour that you accepted the Terms, and settings such as light or dark kept in your browser.

## Your rights

You can ask us to see your data, correct it, delete it, limit or refuse its use, or give you a copy to take elsewhere. Write to sen0mar@outlook.com: we answer within a month.

If our answer doesn’t satisfy you, you can complain to the CNIL (cnil.fr) or to the data protection authority of your country.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 2, 'es', $text$Omar Senhaji Malih, una persona particular en Francia, es responsable de tus datos en Samepins (samepins.com). Escribe a sen0mar@outlook.com para cualquier cosa sobre esta página.

## Qué guardamos y por qué

- Tu nombre, tu correo, tu idioma y la fecha en que aceptaste las Condiciones: para darte la cuenta que pediste (nuestro contrato contigo).
- Tu contraseña, solo como un «hash»: un código que nos permite comprobarla, pero no leerla.
- Si vendes: tu fecha de nacimiento, para comprobar que tienes 18 años o más; el país en el que vives; la fecha en que aceptaste el contrato de venta; y el número de tu cuenta de Stripe y si puede recibir pagos (nuestro contrato contigo).
- Tus sesiones: cuándo iniciaste sesión y el tipo de navegador que usaste. Una sesión termina tras 30 días sin visitas.
- Contadores de los intentos de iniciar sesión, hechos con tu correo y tu dirección de red de una forma que no podemos volver a leer: para frenar a quien adivina contraseñas (nuestro interés legítimo en proteger las cuentas).
- Registros técnicos de las peticiones, con el número de tu cuenta pero sin tu nombre, tu correo ni tu dirección IP: para encontrar fallos (nuestro interés legítimo en que el sitio funcione).

No vendemos tus datos, no mostramos publicidad y no te seguimos en otros sitios.

## Quién nos ayuda

- Amazon Web Services: servidores, base de datos y copias de seguridad en Irlanda, entrega de las páginas y nuestros correos.
- Stripe, solo si vendes: comprueba quién eres y te paga. Le damos el número de tu cuenta aquí y tu país. Tus demás datos se los das en sus propias páginas, con su propia política de privacidad, y no los copiamos en Samepins.
- Cloudflare (Turnstile): comprueba que una persona, y no un robot, rellena los formularios de inicio de sesión. Ve tu dirección IP y datos de tu navegador.
- Have I Been Pwned: nos dice si una contraseña apareció en una filtración conocida. Solo recibe los 5 primeros caracteres de un hash, nunca tu contraseña ni tu correo.
- Sentry (en la UE) y Grafana Cloud: avisos de errores y registros técnicos, sin tu nombre ni tu correo.

Algunas de estas empresas son estadounidenses. Cuando los datos salen de la Unión Europea, es bajo el Marco de Privacidad de Datos UE-EE. UU. o los contratos tipo de la Comisión Europea.

## Cuánto tiempo

- Tu cuenta: hasta que nos pidas borrarla.
- Registros técnicos: 14 días.
- Copias de seguridad: unos 30 días; después, los datos borrados desaparecen también de ellas.

## Cookies

Solo usamos lo que el sitio necesita, por eso no hay aviso de cookies: una cookie que mantiene tu sesión abierta, otra que recuerda durante una hora que aceptaste las Condiciones, y ajustes como el modo claro u oscuro guardados en tu navegador.

## Tus derechos

Puedes pedirnos ver tus datos, corregirlos, borrarlos, limitar su uso u oponerte a él, o recibir una copia para llevártela. Escribe a sen0mar@outlook.com: respondemos en un mes como máximo.

Si nuestra respuesta no te convence, puedes reclamar ante la CNIL (cnil.fr) o ante la autoridad de protección de datos de tu país.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 2, 'it', $text$Omar Senhaji Malih, una persona privata in Francia, è responsabile dei tuoi dati su Samepins (samepins.com). Scrivi a sen0mar@outlook.com per qualsiasi cosa su questa pagina.

## Cosa conserviamo e perché

- Il tuo nome, la tua email, la tua lingua e la data in cui hai accettato i Termini: per darti l’account che hai chiesto (il nostro contratto con te).
- La tua password, solo come «hash»: un codice che ci permette di verificarla, ma non di leggerla.
- Se vendi: la tua data di nascita, per verificare che hai almeno 18 anni; il paese in cui vivi; la data in cui hai accettato il contratto di vendita; e il numero del tuo account Stripe e se può ricevere pagamenti (il nostro contratto con te).
- Le tue sessioni: quando hai fatto l’accesso e il tipo di browser usato. Una sessione finisce dopo 30 giorni senza visite.
- Contatori dei tentativi di accesso, ricavati dalla tua email e dal tuo indirizzo di rete in una forma che non possiamo rileggere: per fermare chi prova a indovinare le password (il nostro legittimo interesse a proteggere gli account).
- Registri tecnici delle richieste, con il numero del tuo account ma senza nome, email o indirizzo IP: per trovare i guasti (il nostro legittimo interesse a un sito che funziona).

Non vendiamo i tuoi dati, non mostriamo pubblicità e non ti seguiamo su altri siti.

## Chi ci aiuta

- Amazon Web Services: server, database e backup in Irlanda, consegna delle pagine e le nostre email.
- Stripe, solo se vendi: verifica chi sei e ti paga. Gli diamo il numero del tuo account qui e il tuo paese. Gli altri tuoi dati li inserisci sulle sue pagine, secondo la sua informativa sulla privacy, e non li copiamo su Samepins.
- Cloudflare (Turnstile): controlla che sia una persona, e non un robot, a compilare i moduli di accesso. Vede il tuo indirizzo IP e dati sul tuo browser.
- Have I Been Pwned: ci dice se una password è apparsa in una fuga di dati nota. Riceve solo i primi 5 caratteri di un hash, mai la tua password o la tua email.
- Sentry (nell’UE) e Grafana Cloud: segnalazioni di errori e registri tecnici, senza il tuo nome o la tua email.

Alcune di queste aziende sono americane. Quando i dati escono dall’Unione europea, avviene secondo il Data Privacy Framework UE-USA o i contratti tipo della Commissione europea.

## Per quanto tempo

- Il tuo account: finché non ci chiedi di cancellarlo.
- Registri tecnici: 14 giorni.
- Backup: circa 30 giorni; dopo, i dati cancellati spariscono anche da lì.

## Cookie

Usiamo solo ciò che serve al sito, per questo non c’è un banner: un cookie che ti mantiene connesso, uno che ricorda per un’ora che hai accettato i Termini, e impostazioni come il tema chiaro o scuro salvate nel tuo browser.

## I tuoi diritti

Puoi chiederci di vedere i tuoi dati, correggerli, cancellarli, limitarne l’uso o opporti, o riceverne una copia da portare altrove. Scrivi a sen0mar@outlook.com: rispondiamo entro un mese.

Se la nostra risposta non ti soddisfa, puoi fare reclamo alla CNIL (cnil.fr) o all’autorità per la protezione dei dati del tuo paese.$text$);
--> statement-breakpoint
INSERT INTO app.legal_texts (kind, version, locale, body) VALUES ('privacy', 2, 'fr', $text$Omar Senhaji Malih, un particulier en France, est responsable de vos données sur Samepins (samepins.com). Écrivez à sen0mar@outlook.com pour toute question sur cette page.

## Ce que nous gardons, et pourquoi

- Votre nom, votre adresse e-mail, votre langue et la date à laquelle vous avez accepté les Conditions : pour vous fournir le compte que vous avez demandé (notre contrat avec vous).
- Votre mot de passe, uniquement sous forme de « hash » : un code qui permet de le vérifier, mais pas de le lire.
- Si vous vendez : votre date de naissance, pour vérifier que vous avez 18 ans ou plus ; le pays où vous vivez ; la date à laquelle vous avez accepté le contrat de vente ; et le numéro de votre compte Stripe et s’il peut recevoir des paiements (notre contrat avec vous).
- Vos sessions : le moment de la connexion et le type de navigateur utilisé. Une session se termine après 30 jours sans visite.
- Des compteurs des tentatives de connexion, tirés de votre e-mail et de votre adresse réseau sous une forme que nous ne pouvons pas relire : pour arrêter ceux qui devinent des mots de passe (notre intérêt légitime à protéger les comptes).
- Des journaux techniques des requêtes, avec le numéro de votre compte mais sans votre nom, votre e-mail ni votre adresse IP : pour trouver les pannes (notre intérêt légitime à avoir un site qui fonctionne).

Nous ne vendons pas vos données, nous n’affichons pas de publicité et nous ne vous suivons pas sur d’autres sites.

## Qui nous aide

- Amazon Web Services : serveurs, base de données et sauvegardes en Irlande, envoi des pages et de nos e-mails.
- Stripe, seulement si vous vendez : vérifie votre identité et vous paie. Nous lui donnons le numéro de votre compte ici et votre pays. Vous lui donnez vos autres informations sur ses propres pages, selon sa propre politique de confidentialité, et nous ne les copions pas sur Samepins.
- Cloudflare (Turnstile) : vérifie qu’une personne, et non un robot, remplit les formulaires de connexion. Il voit votre adresse IP et des informations sur votre navigateur.
- Have I Been Pwned : nous dit si un mot de passe figure dans une fuite connue. Il ne reçoit que les 5 premiers caractères d’un hash, jamais votre mot de passe ni votre e-mail.
- Sentry (dans l’UE) et Grafana Cloud : rapports d’erreurs et journaux techniques, sans votre nom ni votre e-mail.

Certaines de ces entreprises sont américaines. Quand des données quittent l’Union européenne, c’est dans le cadre du Data Privacy Framework UE-États-Unis ou des contrats types de la Commission européenne.

## Combien de temps

- Votre compte : jusqu’à ce que vous demandiez sa suppression.
- Journaux techniques : 14 jours.
- Sauvegardes : environ 30 jours ; ensuite, les données supprimées en disparaissent aussi.

## Cookies

Nous n’utilisons que ce dont le site a besoin, c’est pourquoi il n’y a pas de bandeau : un cookie qui vous garde connecté, un autre qui retient pendant une heure que vous avez accepté les Conditions, et des réglages comme le mode clair ou sombre gardés dans votre navigateur.

## Vos droits

Vous pouvez nous demander de voir vos données, de les corriger, de les supprimer, d’en limiter l’usage ou de vous y opposer, ou d’en recevoir une copie à emporter ailleurs. Écrivez à sen0mar@outlook.com : nous répondons en un mois au plus.

Si notre réponse ne vous convient pas, vous pouvez vous adresser à la CNIL (cnil.fr) ou à l’autorité de protection des données de votre pays.$text$);
