const SUPABASE_URL = 'https://TON-PROJET.supabase.co';
const SUPABASE_KEY = 'TA-CLE-PUBLIQUE';

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let pseudo = localStorage.getItem('pseudo');
if (!pseudo) {
  pseudo = prompt('Choisis ton pseudo :') || 'Joueur';
  localStorage.setItem('pseudo', pseudo);
}

const boite = document.getElementById('messages');
const formulaire = document.getElementById('form');
const champ = document.getElementById('champ');
let salonActuel = '';
let canal = null;
let messages = [];

async function ouvrirSalon(salon) {
  salonActuel = salon;

  if (canal) {
    await client.removeChannel(canal);
  }

  const { data, error } = await client
    .from('messages')
    .select('*')
    .eq('salon', salon)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    console.error(error);
    boite.textContent = 'Erreur de connexion au chat.';
    return;
  }

  messages = data.reverse();
  afficher();

  canal = client
    .channel('salon-' + salon)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: 'salon=eq.' + salon },
      payload => {
        messages.push(payload.new);
        afficher();
      }
    )
    .subscribe();
}

function afficher() {
  boite.innerHTML = '';
  messages.forEach(m => {
    const bulle = document.createElement('div');
    bulle.className = 'msg' + (m.auteur === pseudo ? ' moi' : '');
    const auteur = document.createElement('strong');
    auteur.textContent = m.auteur;
    const texte = document.createElement('span');
    texte.textContent = m.texte;
    bulle.append(auteur, texte);
    boite.appendChild(bulle);
  });
  boite.scrollTop = boite.scrollHeight;
}

formulaire.addEventListener('submit', async e => {
  e.preventDefault();
  const texte = champ.value.trim();
  if (!texte) return;
  champ.value = '';
  const { error } = await client
    .from('messages')
    .insert({ salon: salonActuel, auteur: pseudo, texte });
  if (error) console.error(error);
});
