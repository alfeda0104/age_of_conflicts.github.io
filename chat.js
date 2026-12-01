let pseudo = localStorage.getItem('pseudo');
if (!pseudo) {
  pseudo = prompt('Choisis ton pseudo :') || 'Joueur';
  localStorage.setItem('pseudo', pseudo);
}

const boite = document.getElementById('messages');
const formulaire = document.getElementById('form');
const champ = document.getElementById('champ');
let stock = '';
let messages = [];

function ouvrirSalon(cle) {
  stock = 'chat_' + cle;
  messages = JSON.parse(localStorage.getItem(stock) || '[]');
  afficher();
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

formulaire.addEventListener('submit', e => {
  e.preventDefault();
  const texte = champ.value.trim();
  if (!texte) return;
  messages.push({ auteur: pseudo, texte });
  localStorage.setItem(stock, JSON.stringify(messages.slice(-100)));
  champ.value = '';
  afficher();
});
