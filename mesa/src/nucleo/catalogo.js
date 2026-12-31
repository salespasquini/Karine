// O que o app sabe sobre cada alimento: como as pessoas o chamam, onde costuma ficar, quanto pesa e quanto custa mais ou menos.
// Uma linha por alimento, em colunas:
// "Outros nomes" são só sinônimos: o que é parecido, mas é outro alimento, ganha linha própria (ver TROCA). O nome tem de bater inteiro (ver reconhecer).
//   chave | nome | outros nomes | categoria | local | unidade comum | g por unidade | g por colher de sopa | embalagem vendida (g) | preço da embalagem (R$) | g por fatia
// Embalagem com "~" é vendida por peso: o custo é proporcional ao que falta. Preços: referência de outubro de 2026, corrigíveis no app.
const TABELA = `
frango_peito|Peito de frango|file de frango,file de peito de frango,sassami,file de peito,peito de frango moido|carnes|freezer|kg|200|15|~1000|22|
frango|Frango||carnes|freezer|kg|200|15|~1000|20|
frango_desfiado|Frango desfiado|frango cozido desfiado,peito de frango desfiado,frango cozido e desfiado|carnes|geladeira|g||10|~1000|35|
sobrecoxa|Sobrecoxa|sobrecoxa de frango,coxa e sobrecoxa,coxa e sobrecoxa de frango,coxa,coxa de frango|carnes|freezer|kg|170||~1000|13.2|
asa|Asa de frango|asinha de frango,asinha,coxinha da asa|carnes|freezer|kg|80||~1000|18|
frango_inteiro|Frango inteiro|galeto|carnes|freezer|un|2000||~1000|14|
carne_moida|Carne moída|patinho moido,acem moido,carne bovina moida,carne moida bovina,carne moida de patinho,carne moida de acem,carne moida de primeira,carne moida de segunda,moida|carnes|freezer|kg||15|~1000|38|
alcatra|Alcatra|bife de alcatra,miolo de alcatra|carnes|freezer|kg|120||~1000|50|
maminha|Maminha|bife de maminha|carnes|freezer|kg|120||~1000|55|
coxao_mole|Coxão mole|bife de coxao mole|carnes|freezer|kg|120||~1000|45|
patinho|Patinho|bife de patinho|carnes|freezer|kg|120||~1000|45|
contrafile|Contrafilé|contra file,bife de contrafile,bife de chorizo|carnes|freezer|kg|220||~1000|60|
ancho|Bife ancho|ancho,entrecote|carnes|freezer|kg|400||~1000|85|
picanha|Picanha||carnes|freezer|kg|||~1000|80|
file_mignon|Filé-mignon|file mignon bovino,bife de file mignon,medalhao de file mignon|carnes|freezer|kg|150||~1000|85|
acem|Acém|acem em cubos|carnes|freezer|kg|||~1000|36|
paleta|Paleta bovina|paleta,miolo de paleta|carnes|freezer|kg|||~1000|36|
musculo|Músculo|ossobuco sem osso,musculo bovino|carnes|freezer|kg|||~1000|34|
bisteca|Bisteca suína|bisteca,costeleta suina|carnes|freezer|kg|250||~1000|22|
costelinha|Costelinha suína|costelinha,costela suina,costelinha de porco|carnes|freezer|kg|||~1000|32|
lombo|Lombo suíno|lombo,lombo de porco|carnes|freezer|kg|||~1000|28|
file_mignon_suino|Filé-mignon suíno|filezinho suino,file mignon de porco|carnes|freezer|kg|400||~1000|32|
linguica|Linguiça toscana|linguica de churrasco,linguica fresca|carnes|geladeira|kg|100||~1000|22|
linguica_frango|Linguiça de frango||carnes|freezer|kg|100||~1000|22|
linguica_qual|Linguiça|gomo de linguica|carnes|geladeira|kg|100||~1000|22|
calabresa|Linguiça calabresa|calabresa,calabresa defumada,linguica calabresa defumada|carnes|geladeira|pacote|200||400|15|5
salsicha|Salsicha||carnes|geladeira|pacote|50||500|8|
bacon|Bacon|bacon defumado|carnes|geladeira|pacote||10|250|16|15
pancetta_qual|Pancetta|panceta,panceta suina|carnes|geladeira|pacote||10|100|18|10
pancetta|Pancetta curada|panceta curada|carnes|geladeira|pacote||10|100|18|10
carne_seca|Carne-seca|carne seca,charque,jaba|carnes|geladeira|pacote||12|400|32|
carne_sol|Carne de sol||carnes|geladeira|pacote||12|500|35|
rosbife|Rosbife|rosbife fatiado|carnes|geladeira|g|||~1000|90|20
tilapia|Tilápia|file de tilapia,saint peter|carnes|freezer|g|175||~1000|50|
merluza|Merluza|file de merluza|carnes|freezer|g|150||~1000|38|
peixe|Peixe branco|peixe,file de peixe,file de peixe branco|carnes|freezer|g|150||~1000|42|
pescada|Pescada|file de pescada|carnes|freezer|g|150||~1000|40|
salmao|Salmão|posta de salmao|carnes|freezer|g|180||~1000|95|
bacalhau|Bacalhau dessalgado|bacalhau|carnes|freezer|g|||~1000|95|
camarao|Camarão|camarao rosa,camarao cinza,camarao sete barbas|carnes|freezer|g|||~1000|75|
atum|Atum em lata|atum,atum em conserva,atum solido,atum ralado em lata|despensa|despensa|lata|170||170|8|
sardinha|Sardinha em lata|sardinha,sardinha em conserva|despensa|despensa|lata|125||125|6|
hamburguer|Hambúrguer congelado|hamburguer,hamburger|carnes|freezer|caixa|56||672|22|
ovo|Ovos|ovo,gema,clara,ovo caipira,ovo branco,ovo vermelho,gema de ovo,clara de ovo|laticinios|geladeira|un|50||600|10|
presunto|Presunto|presunto cozido|laticinios|geladeira|g||10|~1000|40|15
apresuntado|Apresuntado||laticinios|geladeira|g||10|~1000|28|15
presunto_cru|Presunto cru|prosciutto,jamon,presunto parma|laticinios|geladeira|g||10|100|20|12
peito_peru|Peito de peru|peito de peru defumado|laticinios|geladeira|g|||~1000|60|15
mucarela|Muçarela|mussarela,mozarela,queijo mussarela,queijo mucarela,queijo mozarela|laticinios|geladeira|g||8|~1000|50|20
queijo_prato|Queijo prato|prato fatiado|laticinios|geladeira|g||8|~1000|52|20
cheddar|Queijo cheddar|cheddar|laticinios|geladeira|pacote||8|150|12|20
parmesao|Parmesão|queijo parmesao|laticinios|geladeira|pacote||6|100|11|10
pecorino|Pecorino|queijo pecorino|laticinios|geladeira|pacote||6|150|35|10
minas|Queijo minas frescal|queijo minas,queijo de minas,minas frescal,queijo frescal,queijo branco,queijo minas fresco|laticinios|geladeira|pacote||10|400|22|25
queijo_coalho|Queijo coalho|queijo de coalho|laticinios|geladeira|pacote||10|350|24|25
minas_padrao|Queijo minas padrão|minas padrao|laticinios|geladeira|pacote||10|500|32|25
provolone|Provolone|queijo provolone|laticinios|geladeira|g||6|~1000|80|20
gruyere|Gruyère|queijo gruyere|laticinios|geladeira|g||8|~1000|140|20
gorgonzola|Gorgonzola|queijo gorgonzola|laticinios|geladeira|g||10|~1000|85|
bufala|Muçarela de búfala|mucarela de bufala,mussarela de bufala,mozarela de bufala,minibufala,bufala|laticinios|geladeira|pacote|||200|20|
queijo|Queijo||laticinios|geladeira|g||8|~1000|50|20
cream_cheese|Cream cheese|philadelphia,queijo cremoso philadelphia|laticinios|geladeira|pote||20|150|9|
requeijao|Requeijão|requeijao cremoso,catupiry,requeijao catupiry|laticinios|geladeira|pote||20|200|9|
manteiga|Manteiga|manteiga sem sal,manteiga com sal|laticinios|geladeira|pote||14|200|13|
margarina|Margarina||laticinios|geladeira|pote||14|500|10|
leite|Leite|leite integral,leite desnatado,leite semidesnatado,leite uht,leite longa vida,leite de vaca|laticinios|despensa|L||15|1000|5.5|
leite_condensado|Leite condensado||despensa|despensa|lata||20|395|7|
leite_coco|Leite de coco||despensa|despensa|garrafa||15|200|5|
coco_ralado|Coco ralado|coco seco ralado|despensa|despensa|pacote||6|100|6|
agua_coco|Água de coco||outros|geladeira|L||15|1000|12|
leite_po|Leite em pó|leite ninho,leite em po integral,leite em po desnatado|despensa|despensa|pacote||8|400|18|
doce_leite|Doce de leite||despensa|geladeira|pote||20|400|13|
creme_leite|Creme de leite|creme de leite de caixinha,creme de leite em caixinha,caixinha de creme de leite,creme de leite de lata,creme de leite em lata,creme de leite uht|laticinios|despensa|caixa|200|15|200|4|
creme_azedo|Creme azedo|sour cream|laticinios|geladeira|pote||15|200|14|
creme_fresco|Creme de leite fresco|nata fresca,creme de leite de garrafa|laticinios|geladeira|garrafa||15|500|18|
iogurte|Iogurte natural|iogurte,iogurte sem acucar,iogurte natural sem acucar,iogurte natural integral,iogurte natural desnatado,iogurte integral|laticinios|geladeira|pote|170|15|170|4|
batata|Batata|batata inglesa,batata asterix|hortifruti|fruteira|kg|165||~1000|6.7|
batata_doce|Batata-doce|batata doce,batata doce roxa|hortifruti|fruteira|kg|200||~1000|6|
mandioca|Mandioca|aipim,macaxeira|hortifruti|geladeira|kg|300||~1000|7|
mandioquinha|Mandioquinha|batata baroa,batata salsa|hortifruti|geladeira|kg|120||~1000|14|
cebola|Cebola|cebola branca,cebola amarela|hortifruti|fruteira|un|150|10|~1000|5|15
cebola_roxa|Cebola roxa||hortifruti|fruteira|un|150|10|~1000|7|15
alho|Alho|dente de alho,cabeca de alho|hortifruti|fruteira|un|50|10|50|2|
alho_poro|Alho-poró|alho poro,alho porro|hortifruti|geladeira|un|150||150|7|
tomate|Tomate|tomate italiano,tomate salada,tomate debora|hortifruti|fruteira|un|130||~1000|7|20
tomate_cereja|Tomate-cereja|tomate cereja,tomate grape,sweet grape,tomatinho cereja|hortifruti|geladeira|bandeja|12||250|7|
cenoura|Cenoura||hortifruti|geladeira|un|120|8|~1000|5|
beterraba|Beterraba||hortifruti|geladeira|un|180||~1000|5|
brocolis|Brócolis|brocolis ninja,brocolis ramoso|hortifruti|geladeira|un|300||300|7|
couve_flor|Couve-flor|couve flor|hortifruti|geladeira|un|500||500|8|
couve|Couve|couve manteiga|hortifruti|geladeira|maço|200||200|4|15
repolho|Repolho|repolho branco,repolho verde|hortifruti|geladeira|un|800||800|6|
repolho_roxo|Repolho roxo||hortifruti|geladeira|un|800||800|8|
alface|Alface|alface crespa,alface americana,alface lisa,alface roxa,alface mimosa|hortifruti|geladeira|un|250||250|4|10
mix_folhas|Mix de folhas|folhas verdes,salada de folhas,mix de salada|hortifruti|geladeira|pacote|||120|9|
agriao|Agrião||hortifruti|geladeira|maço|150||150|5|5
rucula|Rúcula||hortifruti|geladeira|maço|100||100|5|5
espinafre|Espinafre||hortifruti|geladeira|maço|200||200|5|
pepino|Pepino|pepino japones|hortifruti|geladeira|un|180||~1000|7|
pimentao|Pimentão||hortifruti|geladeira|un|160||~1000|11|
pimentao_vermelho|Pimentão vermelho|pimentao amarelo|hortifruti|geladeira|un|160||~1000|13|
pimentao_verde|Pimentão verde||hortifruti|geladeira|un|160||~1000|8|
abacate|Abacate||hortifruti|fruteira|un|400||~1000|9|
avocado|Avocado||hortifruti|fruteira|un|180||~1000|20|
limao|Limão-taiti|limao,limao tahiti|hortifruti|geladeira|un|80|15|~1000|6|
limao_siciliano|Limão-siciliano|limao amarelo,limone|hortifruti|geladeira|un|110|15|~1000|14|
limao_cravo|Limão-cravo|limao rosa,limao capeta|hortifruti|geladeira|un|90|15|~1000|7|
laranja|Laranja|laranja pera|hortifruti|fruteira|un|180||~1000|4|
tangerina|Tangerina|mexerica,bergamota,ponkan|hortifruti|fruteira|un|150||~1000|5|
banana|Banana|banana prata,banana nanica|hortifruti|fruteira|un|100||~1000|5.3|
banana_terra|Banana-da-terra|banana comprida|hortifruti|fruteira|un|250||~1000|8|
maca|Maçã|maca gala,maca fuji,maca argentina,maca vermelha|hortifruti|geladeira|un|150||~1000|10|
pera|Pera|pera williams,pera portuguesa|hortifruti|geladeira|un|170||~1000|13|
mamao|Mamão|papaia,mamao papaia,mamao formosa|hortifruti|fruteira|un|500||~1000|8|
manga|Manga||hortifruti|fruteira|un|400||~1000|7|
abacaxi|Abacaxi||hortifruti|fruteira|un|1300||1300|8|
uva|Uva|uva verde,uva roxa,uva thompson,uva niagara|hortifruti|geladeira|bandeja|||500|9|
uva_passa|Uva-passa|passas,uva passa branca,uva passa preta|despensa|despensa|pacote||10|200|9|
morango|Morango||hortifruti|geladeira|bandeja|15||250|9|
melancia|Melancia||hortifruti|geladeira|un|||~1000|3|
abobrinha|Abobrinha||hortifruti|geladeira|un|250||~1000|6|
chuchu|Chuchu||hortifruti|geladeira|un|250||~1000|5|
milho_espiga|Espiga de milho|milho na espiga,milho da espiga,milho verde na espiga|hortifruti|geladeira|un|200||~1000|10|
ervilha_torta|Ervilha-torta|ervilha de vagem|hortifruti|geladeira|bandeja|||200|10|
vagem|Vagem|vagem macarrao|hortifruti|geladeira|g|||~1000|14|
abobora|Abóbora||hortifruti|geladeira|un|||~1000|5|
gengibre|Gengibre|gengibre fresco|hortifruti|geladeira|un|50|6|50|2|
gengibre_po|Gengibre em pó||despensa|despensa|pote||6|30|7|
cebolinha|Cebolinha|cebolinha verde|hortifruti|geladeira|maço|50|4|50|3|
salsinha|Salsinha|salsa|hortifruti|geladeira|maço|50|4|50|3|
cheiro_verde|Cheiro-verde|cheiro verde|hortifruti|geladeira|maço|60|4|60|3|
coentro|Coentro||hortifruti|geladeira|maço|50|4|50|3|
manjericao|Manjericão|folha de manjericao|hortifruti|geladeira|maço|30|2|30|5|
hortela|Hortelã|menta fresca,folha de hortela|hortifruti|geladeira|maço|30|2|30|4|
alecrim|Alecrim|ramo de alecrim,alecrim seco|hortifruti|despensa|maço|3|3|15|4|
tomilho|Tomilho|ramo de tomilho,tomilho seco,tomilho fresco|hortifruti|despensa|maço|3|3|15|5|
salvia|Sálvia|folha de salvia,salvia seca,salvia fresca|hortifruti|despensa|maço|3|2|15|5|
arroz|Arroz|arroz branco,arroz agulhinha,arroz parboilizado,arroz branco agulhinha,arroz agulhinha parboilizado,arroz branco parboilizado,arroz prato fino|despensa|despensa|kg||12|1000|6|
arroz_integral|Arroz integral|arroz agulhinha integral|despensa|despensa|kg||12|1000|8|
arroz_japones|Arroz japonês|arroz para sushi,arroz de sushi|despensa|despensa|kg||12|1000|14|
arroz_arboreo|Arroz arbóreo|arroz para risoto,arroz carnaroli,arroz de risoto|despensa|despensa|pacote||12|500|14|
feijao|Feijão-carioca|feijao,feijao carioquinha|despensa|despensa|kg||12|1000|9|
feijao_preto|Feijão-preto||despensa|despensa|kg||12|1000|9|
feijao_vermelho|Feijão-vermelho||despensa|despensa|pacote||12|500|9|
feijao_branco|Feijão-branco||despensa|despensa|lata||15|250|7|
grao_bico|Grão-de-bico||despensa|despensa|lata||15|250|7|
lentilha|Lentilha||despensa|despensa|pacote||12|500|10|
espaguete|Espaguete|massa longa,spaghetti,macarrao espaguete,talharim,macarrao talharim,tagliatelle,linguine,fettuccine,espaguete integral|despensa|despensa|pacote|||500|5|
penne|Penne|massa curta,macarrao penne,rigatoni,macarrao parafuso,parafuso,macarrao curto,cotovelo,macarrao cotovelo,fusilli,macarrao fusilli,penne integral|despensa|despensa|pacote|||500|5|
macarrao|Macarrão|massa|despensa|despensa|pacote|||500|5|
lasanha|Massa de lasanha|folha de massa de lasanha,folha de lasanha,massa para lasanha,massa fresca para lasanha|despensa|despensa|pacote|20||200|8|
miojo|Macarrão instantâneo|miojo,lamen|despensa|despensa|pacote|||80|3|
farinha_trigo|Farinha de trigo|farinha,farinha branca|despensa|despensa|kg||7.5|1000|5|
farinha_amendoas|Farinha de amêndoas|farinha de amendoa|despensa|despensa|pacote||6|200|25|
semolina|Semolina|semola,semolina de trigo|despensa|despensa|pacote||10|500|8|
farinha_mandioca|Farinha de mandioca|farinha de mandioca torrada|despensa|despensa|pacote||9|500|7|
farofa_pronta|Farofa pronta|farofa,farofa temperada,farofa pronta temperada|despensa|despensa|pacote||9|400|8|
farinha_rosca|Farinha de rosca||despensa|despensa|pacote||8|500|7|
panko|Farinha panko|panko|despensa|despensa|pacote||4|200|12|
amido|Amido de milho|maisena,maizena,amido|despensa|despensa|caixa||8|200|6|
tapioca|Goma de tapioca|tapioca,goma|despensa|geladeira|pacote||15|500|7|
aveia|Aveia|aveia em flocos|despensa|despensa|pacote||8|170|5|
fuba|Fubá||despensa|despensa|pacote||9|500|4|
fermento|Fermento em pó|fermento,fermento quimico,fermento quimico em po,fermento para bolo|despensa|despensa|pote||12|100|4|
fermento_biologico|Fermento biológico|fermento de pao,fermento seco,fermento biologico seco,fermento biologico fresco|despensa|despensa|pacote||9|10|3|
bicarbonato|Bicarbonato de sódio|bicarbonato|despensa|despensa|pote||14|80|5|
acucar|Açúcar|acucar refinado,acucar cristal|despensa|despensa|kg||12|1000|4.5|
acucar_confeiteiro|Açúcar de confeiteiro|acucar impalpavel|despensa|despensa|pacote||8|500|7|
acucar_mascavo|Açúcar mascavo|mascavo|despensa|despensa|pacote||12|500|9|
acucar_demerara|Açúcar demerara|demerara|despensa|despensa|pacote||12|1000|9|
mel|Mel||despensa|despensa|pote||20|250|18|
chocolate_po|Chocolate em pó|chocolate em po soluvel|despensa|despensa|pote||8|200|12|
cacau|Cacau em pó|cacau,cacau 100%,cacau em po 100%|despensa|despensa|pote||7|200|22|
achocolatado|Achocolatado|achocolatado em po,nescau,toddy|despensa|despensa|pote||10|370|10|
chocolate|Chocolate amargo|chocolate meio amargo,barra de chocolate amargo,barra de chocolate meio amargo|despensa|despensa|un|90||90|9|
chocolate_leite|Chocolate ao leite|barra de chocolate,barra de chocolate ao leite|despensa|despensa|un|90||90|8|
baunilha|Essência de baunilha|baunilha|despensa|despensa|garrafa||15|30|6|
canela|Canela|canela em po|despensa|despensa|pote||7|30|5|
extrato_tomate|Extrato de tomate|extrato|despensa|despensa|lata||16|130|4|
molho_tomate|Molho de tomate|sache de molho de tomate|despensa|despensa|pacote||15|300|3|
passata|Passata|passata de tomate|despensa|despensa|garrafa||15|700|13|
tomate_pelado|Tomate pelado|lata de tomate pelado,tomate pelado em lata|despensa|despensa|lata|400||400|9|
tomate_seco|Tomate seco||despensa|geladeira|pote||15|150|16|
milho|Milho em lata|milho,milho verde,milho em conserva,milho verde em conserva,milho verde em lata|despensa|despensa|lata|170|12|170|4|
ervilha|Ervilha|ervilha em lata,ervilha congelada,ervilha em conserva|despensa|despensa|lata|170|12|170|4|
mix_legumes|Mix de legumes|legumes congelados,selecao de legumes|hortifruti|freezer|pacote|||1000|15|
azeitona|Azeitona|azeitona preta,azeitona verde|despensa|geladeira|pote|4|10|150|9|
alcaparra|Alcaparras|alcaparra|despensa|geladeira|pote||9|60|12|
picles|Picles||despensa|geladeira|pote||12|200|14|
azeite|Azeite|azeite de oliva,azeite em spray,azeite extra virgem|despensa|despensa|garrafa||13|500|38|
dende|Azeite de dendê|dende,oleo de dende|despensa|despensa|garrafa||13|200|10|
oleo|Óleo|oleo de soja,oleo de girassol,oleo de canola,oleo de milho,oleo vegetal|despensa|despensa|garrafa||13|900|7|
oleo_gergelim|Óleo de gergelim|oleo de gergelim torrado|despensa|despensa|garrafa||13|100|18|
vinagre|Vinagre|vinagre de alcool,vinagre branco|despensa|despensa|garrafa||15|750|4|
vinagre_vinho|Vinagre de vinho tinto|vinagre de vinho,vinagre tinto|despensa|despensa|garrafa||15|750|7|
vinagre_maca|Vinagre de maçã||despensa|despensa|garrafa||15|750|7|
vinagre_balsamico|Vinagre balsâmico|aceto balsamico,balsamico|despensa|despensa|garrafa||15|500|18|
shoyu|Shoyu|molho shoyu,molho de soja|despensa|geladeira|garrafa||16|150|7|
mostarda|Mostarda|mostarda amarela|despensa|geladeira|pote||15|180|7|
mostarda_dijon|Mostarda Dijon|dijon,mostarda tipo dijon|despensa|geladeira|pote||15|200|18|
ketchup|Ketchup|catchup|despensa|geladeira|garrafa||17|380|9|
maionese|Maionese||despensa|geladeira|pote||14|500|12|
molho_ingles|Molho inglês||despensa|geladeira|garrafa||15|150|6|
barbecue|Molho barbecue|barbecue|despensa|geladeira|garrafa||17|380|13|
caldo_legumes|Caldo de legumes|cubo de caldo de legumes|despensa|despensa|caixa|10||60|4|
caldo_galinha|Caldo de galinha|caldo de frango,cubo de caldo de galinha|despensa|despensa|caixa|10||60|4|
caldo|Caldo|caldo em cubo,cubo de caldo|despensa|despensa|caixa|10||60|4|
caldo_carne|Caldo de carne|cubo de caldo de carne|despensa|despensa|caixa|10||60|4|
vinho_branco|Vinho branco|vinho branco seco|outros|geladeira|garrafa||15|750|35|
vinho|Vinho||outros|geladeira|garrafa||15|750|35|
vinho_tinto|Vinho tinto|vinho tinto seco|outros|geladeira|garrafa||15|750|35|
sal|Sal|sal fino,sal refinado,sal marinho,sal de cozinha|despensa|despensa|pacote||18|1000|3|
sal_grosso|Sal grosso||despensa|despensa|pacote||18|1000|4|
sal_parrilla|Sal de parrilla|sal parrilla|despensa|despensa|pacote||18|500|10|
pimenta|Pimenta-do-reino|pimenta do reino,pimenta preta,pimenta do reino preta|despensa|despensa|pote||7|30|6|
pimenta_dedo|Pimenta dedo-de-moça|dedo de moca|hortifruti|geladeira|un|10|8|50|4|
pimenta_qual|Pimenta||despensa|despensa|pote||7|30|6|
pimenta_calabresa|Pimenta calabresa|calabresa em flocos,pimenta calabresa em flocos|despensa|despensa|pote||6|30|5|
pimenta_caiena|Pimenta caiena|caiena,pimenta de caiena|despensa|despensa|pote||6|30|7|
chipotle|Chipotle|pimenta chipotle,pimenta chipotle em conserva,chipotle em conserva,chipotle em po|despensa|despensa|pote||6|30|18|
paprica|Páprica doce|paprica|despensa|despensa|pote||7|40|6|
colorau|Colorau|colorifico,urucum|despensa|despensa|pacote||7|80|4|
paprica_picante|Páprica picante||despensa|despensa|pote||7|40|7|
paprica_defumada|Páprica defumada||despensa|despensa|pote||7|40|7|
cominho|Cominho||despensa|despensa|pote||6|30|5|
oregano|Orégano||despensa|despensa|pote||3|15|4|
louro|Louro|folha de louro|despensa|despensa|pacote|0.2||5|3|
alho_po|Alho em pó|alho granulado|despensa|despensa|pote||8|40|6|
cebola_po|Cebola em pó||despensa|despensa|pote||8|40|6|
noz_moscada|Noz-moscada|noz moscada|despensa|despensa|un|5|7|5|4|
chimichurri|Chimichurri|chimichurri seco|despensa|despensa|pote||4|30|6|
gergelim|Gergelim|gergelim em grao,semente de gergelim,gergelim branco,gergelim preto|despensa|despensa|pacote||9|100|6|
amendoim|Amendoim|amendoim torrado|despensa|despensa|pacote||9|250|7|
castanha|Castanha de caju|castanha,castanha de caju torrada|despensa|despensa|pacote||9|100|14|
castanha_para|Castanha-do-pará|castanha do brasil|despensa|despensa|pacote||9|100|15|
nozes|Nozes|noz|despensa|despensa|pacote||7|100|16|
batata_palha|Batata palha||despensa|despensa|pacote||4|140|9|
rap10|Rap10|tortilha,mini tortilha,tortilha de trigo,wrap,pao folha|despensa|despensa|pacote|33||330|10|
nachos|Nachos|tortilla chips|despensa|despensa|pacote|||150|12|
pao_forma|Pão de forma|pao de sanduiche|despensa|despensa|pacote|25||450|9|25
pao_frances|Pão francês|paozinho,pao|despensa|despensa|un|50||~1000|16|
pao_hamburguer|Pão de hambúrguer|pao de hamburguer brioche,pao brioche de hamburguer|despensa|despensa|pacote|60||240|10|
pao_hotdog|Pão de cachorro-quente|pao de hot dog|despensa|despensa|pacote|50||200|8|
pao_sirio|Pão sírio|pao arabe,pita|despensa|despensa|pacote|80||320|10|
pao_queijo|Pão de queijo|pao de queijo forno de minas|outros|freezer|pacote|25||1000|22|
bisnaguinha|Bisnaguinha|bisnaga|despensa|despensa|pacote|20||300|8|
biscoito_salgado|Biscoito salgado|cream cracker,bolacha de agua e sal,agua e sal|despensa|despensa|pacote|6||350|5|
biscoito_doce|Biscoito doce|bolacha maisena,biscoito maisena,bolacha doce|despensa|despensa|pacote|6||350|5|
biscoito_recheado|Biscoito recheado|bolacha recheada,wafer|despensa|despensa|pacote|12||140|4|
milho_pipoca|Milho de pipoca|pipoca|despensa|despensa|pacote||12|500|6|
cafe|Café|cafe em po,po de cafe|despensa|despensa|pacote||6|500|25|
achocolatado_caixa|Achocolatado de caixinha|toddynho|despensa|geladeira|un|||200|2.5|
barrinha|Barrinha de cereal||despensa|despensa|un|||22|1.8|
pacoca|Paçoca||despensa|despensa|un|||20|0.7|
suco|Suco||outros|geladeira|L|||1000|9|
refrigerante|Refrigerante|coca cola,guarana|outros|geladeira|L|||2000|10|
cerveja|Cerveja||outros|geladeira|un|||350|4|
agua_mineral|Água com gás|agua mineral|outros|geladeira|garrafa|||500|3|
sorvete|Sorvete||outros|freezer|pote|||1500|25|
pizza_congelada|Pizza congelada||outros|freezer|un|||460|18|
batata_congelada|Batata congelada|batata frita congelada|outros|freezer|pacote|||1000|18|
maracuja|Maracujá|maracuja azedo|hortifruti|geladeira|un|150|15|~1000|11|
goiaba|Goiaba|goiaba vermelha|hortifruti|fruteira|un|170||~1000|9|
kiwi|Kiwi|quiui,kiui|hortifruti|geladeira|un|80||~1000|22|
pessego|Pêssego|pessego fresco|hortifruti|geladeira|un|130||~1000|14|
ameixa_fresca|Ameixa fresca|ameixa vermelha|hortifruti|geladeira|un|70||~1000|16|
melao|Melão|melao amarelo|hortifruti|fruteira|un|1500||~1000|7|
coco_seco|Coco seco|coco inteiro|hortifruti|fruteira|un|400||400|6|
coco_verde|Coco verde||hortifruti|geladeira|un|1500||1500|7|
caqui|Caqui||hortifruti|fruteira|un|150||~1000|12|
figo|Figo|figo fresco|hortifruti|geladeira|un|50||~1000|35|
acerola|Acerola||hortifruti|geladeira|bandeja|||250|8|
jabuticaba|Jabuticaba||hortifruti|geladeira|bandeja|||500|12|
mirtilo|Mirtilo|blueberry|hortifruti|geladeira|bandeja||10|125|15|
framboesa|Framboesa||hortifruti|geladeira|bandeja||10|125|17|
amora|Amora||hortifruti|geladeira|bandeja||10|125|15|
cereja_fresca|Cereja fresca||hortifruti|geladeira|bandeja|||250|22|
lichia|Lichia||hortifruti|geladeira|bandeja|||500|18|
roma|Romã||hortifruti|fruteira|un|250||~1000|22|
pitaia|Pitaia|pitaya|hortifruti|geladeira|un|350||~1000|18|
graviola|Graviola||hortifruti|fruteira|un|1500||~1000|12|
fruta_conde|Fruta-do-conde|pinha,ata|hortifruti|fruteira|un|300||~1000|20|
carambola|Carambola||hortifruti|geladeira|un|120||~1000|14|
nectarina|Nectarina||hortifruti|geladeira|un|130||~1000|15|
maca_verde|Maçã verde|granny smith|hortifruti|geladeira|un|150||~1000|15|
laranja_lima|Laranja-lima||hortifruti|fruteira|un|170||~1000|7|
laranja_bahia|Laranja-bahia|laranja de umbigo|hortifruti|fruteira|un|220||~1000|8|
berinjela|Berinjela||hortifruti|geladeira|un|300||~1000|7|
inhame|Inhame||hortifruti|fruteira|kg|150||~1000|8|
cara|Cará||hortifruti|fruteira|kg|400||~1000|8|
quiabo|Quiabo||hortifruti|geladeira|bandeja|||300|7|
jilo|Jiló||hortifruti|geladeira|un|40||~1000|10|
rabanete|Rabanete||hortifruti|geladeira|maço|200||200|4|
nabo|Nabo||hortifruti|geladeira|un|200||~1000|8|
acelga|Acelga||hortifruti|geladeira|un|800||800|7|
escarola|Escarola|chicoria|hortifruti|geladeira|un|300||300|5|10
almeirao|Almeirão||hortifruti|geladeira|maço|250||250|4|
couve_bruxelas|Couve-de-bruxelas||hortifruti|geladeira|bandeja|||250|15|
aspargo|Aspargo|aspargos frescos|hortifruti|geladeira|maço|200||200|18|
salsao|Salsão|aipo,salsao em talo|hortifruti|geladeira|maço|400||400|8|
erva_doce_qual|Erva-doce||despensa|despensa|pote||6|30|6|
erva_doce_semente|Semente de erva-doce|erva doce em semente,erva doce em grao,erva doce seca,semente de funcho|despensa|despensa|pote||6|30|6|
cha_erva_doce|Chá de erva-doce|cha de funcho|outros|despensa|caixa|||20|7|
erva_doce|Erva-doce fresca (funcho)|erva doce fresca,funcho,bulbo de erva doce|hortifruti|geladeira|un|300||300|9|
palmito|Palmito|palmito em conserva|hortifruti|despensa|pote|||300|22|
broto_feijao|Broto de feijão|moyashi|hortifruti|geladeira|bandeja|||200|5|
cogumelo_paris|Cogumelo Paris|champignon fresco|hortifruti|geladeira|bandeja|||200|10|
champignon_conserva|Champignon em conserva||hortifruti|despensa|pote||10|100|9|
shitake|Shitake|shiitake|hortifruti|geladeira|bandeja|||200|16|
shimeji|Shimeji|shimeji preto,shimeji branco|hortifruti|geladeira|bandeja|||200|13|
abobora_cabotia|Abóbora cabotiá|abobora japonesa,cabotia|hortifruti|geladeira|un|1500||~1000|5|
abobora_pescoco|Abóbora-de-pescoço|abobora seca|hortifruti|geladeira|kg|||~1000|5|
pimenta_cheiro|Pimenta-de-cheiro||hortifruti|geladeira|bandeja||8|50|4|
pimenta_biquinho|Pimenta biquinho|pimenta biquinho em conserva|hortifruti|geladeira|pote||10|150|13|
pimenta_jalapeno|Pimenta jalapeño|jalapenho,jalapeno,pimenta jalapenho|hortifruti|geladeira|bandeja||8|100|9|
tomate_verde|Tomate verde||hortifruti|geladeira|un|130||~1000|8|20
cebola_conserva|Cebola em conserva|cebolinha em conserva|hortifruti|geladeira|pote||12|200|13|
ora_pro_nobis|Ora-pro-nóbis||hortifruti|geladeira|maço|150||150|6|
mostarda_folha|Mostarda em folha|folha de mostarda|hortifruti|geladeira|maço|200||200|5|
endro|Endro|dill|hortifruti|geladeira|maço|30|2|30|6|
manjerona|Manjerona||despensa|despensa|pote||3|10|5|
ervas_finas|Ervas finas||despensa|despensa|pote||3|20|6|
lemon_pepper|Lemon pepper||despensa|despensa|pote||8|50|8|
curry|Curry|caril,curry em po|despensa|despensa|pote||7|40|7|
acafrao_terra|Açafrão-da-terra|curcuma,acafrao,curcuma em po|despensa|despensa|pote||7|40|6|
pimenta_siria|Pimenta síria|sete pimentas|despensa|despensa|pote||6|30|7|
pimenta_branca|Pimenta branca|pimenta do reino branca|despensa|despensa|pote||7|30|8|
cravo|Cravo-da-índia|cravo|despensa|despensa|pote||6|20|6|
canela_pau|Canela em pau|canela em rama|despensa|despensa|pote|||20|7|
anis_estrelado|Anis-estrelado|anis|despensa|despensa|pote|||20|9|
cardamomo|Cardamomo||despensa|despensa|pote||6|20|15|
coentro_grao|Coentro em grão|semente de coentro|despensa|despensa|pote||5|30|5|
salsa_desidratada|Salsa desidratada|salsinha seca,salsinha desidratada,salsa seca|despensa|despensa|pote||2|10|4|
tempero_pronto|Tempero pronto|alho e sal|despensa|despensa|pote||15|300|6|
sal_rosa|Sal rosa|sal do himalaia,sal rosa do himalaia|despensa|despensa|pacote||18|500|9|
fumaca_liquida|Fumaça líquida||despensa|despensa|garrafa||15|100|10|
mostarda_grao|Mostarda em grão||despensa|despensa|pote||11|50|7|
zaatar|Zaatar|za atar|despensa|despensa|pote||6|40|12|
quinoa|Quinoa|quinua,quinoa em grao,quinoa branca,quinoa vermelha,quinoa tricolor|despensa|despensa|pacote||12|250|13|
cuscuz_marroquino|Cuscuz marroquino||despensa|despensa|pacote||12|500|14|
flocao_milho|Flocão de milho|farinha de milho flocada,flocao,farinha de milho em flocos|despensa|despensa|pacote||8|500|4|
trigo_quibe|Trigo para quibe|triguilho|despensa|despensa|pacote||11|500|6|
canjica|Canjica|milho branco|despensa|despensa|pacote||12|500|5|
feijao_fradinho|Feijão-fradinho|feijao de corda|despensa|despensa|pacote||12|500|8|
soja_grao|Soja em grão||despensa|despensa|pacote||12|500|9|
proteina_soja|Proteína de soja|pts,carne de soja,proteina de soja texturizada|despensa|despensa|pacote||5|400|10|
arroz_7_graos|Arroz 7 grãos|arroz com graos|despensa|despensa|pacote||12|1000|13|
granola|Granola|granola sem acucar|despensa|despensa|pacote||8|250|11|
cereal_matinal|Cereal matinal|sucrilhos,corn flakes,cereal|despensa|despensa|caixa||3|250|11|
farelo_aveia|Farelo de aveia||despensa|despensa|pacote||7|200|7|
farinha_aveia|Farinha de aveia||despensa|despensa|pacote||7|200|7|
farinha_integral|Farinha de trigo integral|farinha integral|despensa|despensa|kg|1000|7.5|1000|7|
polvilho_azedo|Polvilho azedo||despensa|despensa|pacote||9|500|9|
polvilho_doce|Polvilho doce|fecula de mandioca|despensa|despensa|pacote||9|500|8|
fecula_batata|Fécula de batata||despensa|despensa|pacote||9|200|9|
farinha_arroz|Farinha de arroz||despensa|despensa|pacote||9|500|9|
farinha_grao_bico|Farinha de grão-de-bico||despensa|despensa|pacote||8|500|14|
nhoque|Nhoque|nhoque de batata|despensa|geladeira|pacote|||500|10|
ravioli|Ravióli|massa recheada,capeletti,cappelletti|despensa|geladeira|pacote|||400|14|
bifum|Bifum|macarrao de arroz|despensa|despensa|pacote|||500|14|
aletria|Aletria|cabelo de anjo,macarrao cabelo de anjo|despensa|despensa|pacote|||500|6|
macarrao_yakisoba|Macarrão para yakisoba||despensa|despensa|pacote|||500|9|
massa_pastel|Massa de pastel||despensa|geladeira|pacote|||500|9|
massa_folhada|Massa folhada||despensa|freezer|pacote|||300|15|
massa_pizza|Massa de pizza|disco de pizza|despensa|geladeira|pacote|||300|11|
mistura_bolo|Mistura para bolo||despensa|despensa|caixa||8|400|6|
chia|Chia|semente de chia|despensa|despensa|pacote||11|200|11|
linhaca|Linhaça|semente de linhaca|despensa|despensa|pacote||9|200|7|
gelatina_sem_sabor|Gelatina sem sabor|gelatina incolor|despensa|despensa|caixa||10|24|6|
gelatina_sabor|Gelatina com sabor||despensa|despensa|caixa||10|20|2.5|
chocolate_branco|Chocolate branco|barra de chocolate branco|despensa|despensa|un|90||90|9|
chocolate_granulado|Chocolate granulado|granulado|despensa|despensa|pacote||10|130|7|
gotas_chocolate|Gotas de chocolate||despensa|despensa|pacote||11|100|9|
creme_avela|Creme de avelã|nutella|despensa|despensa|pote||18|350|25|
goiabada|Goiabada||despensa|despensa|un|300||300|8|20
geleia|Geleia|geleia de frutas,geleia de morango|despensa|geladeira|pote||20|230|14|
melado|Melado de cana|melado|despensa|despensa|pote||20|300|14|
xarope_glicose|Xarope de glicose|glucose de milho,karo,glucose|despensa|despensa|garrafa||20|350|14|
adocante|Adoçante|stevia,sucralose|despensa|despensa|garrafa||12|80|9|
leite_condensado_diet|Leite condensado diet||despensa|despensa|lata||20|335|13|
chantilly|Chantilly|creme para chantilly|despensa|despensa|caixa||5|1000|18|
coco_flocos|Coco em flocos||despensa|despensa|pacote||5|100|9|
pudim_po|Pudim em pó||despensa|despensa|caixa||9|50|4|
ameixa_seca|Ameixa seca|ameixa preta|despensa|despensa|pacote|||200|13|
damasco_seco|Damasco seco|damasco|despensa|despensa|pacote|||100|15|
tamara|Tâmara||despensa|despensa|pacote|||200|15|
cranberry_seca|Cranberry seca|oxicoco,cranberry|despensa|despensa|pacote||10|100|13|
pessego_calda|Pêssego em calda||despensa|despensa|lata|||450|14|
cereja_calda|Cereja em calda|cereja marrasquino,cereja ao marrasquino|despensa|despensa|pote|||100|14|
rapadura|Rapadura||despensa|despensa|un|500||500|9|
marshmallow|Marshmallow||despensa|despensa|pacote|||250|10|
biscoito_champanhe|Biscoito champanhe|biscoito ingles,biscoito champagne|despensa|despensa|pacote|||150|9|
leite_po_sem_lactose|Leite em pó sem lactose||despensa|despensa|pacote||8|300|22|
amendoas|Amêndoas||despensa|despensa|pacote||9|100|15|
avela|Avelã||despensa|despensa|pacote||9|100|18|
pistache|Pistache||despensa|despensa|pacote||9|100|28|
macadamia|Macadâmia||despensa|despensa|pacote||9|100|25|
semente_abobora|Semente de abóbora||despensa|despensa|pacote||9|100|11|
semente_girassol|Semente de girassol||despensa|despensa|pacote||9|100|7|
pasta_amendoim|Pasta de amendoim|manteiga de amendoim|despensa|despensa|pote||16|450|20|
tahine|Tahine|pasta de gergelim,tahini|despensa|despensa|pote||15|200|17|
ricota|Ricota|queijo ricota,ricota fresca|laticinios|geladeira|pacote||15|300|13|25
cottage|Cottage|queijo cottage|laticinios|geladeira|pote||15|200|11|
brie|Brie|queijo brie|laticinios|geladeira|un|125||125|20|20
camembert|Camembert|queijo camembert|laticinios|geladeira|un|125||125|22|20
emmental|Emmental|queijo suico,queijo emmental|laticinios|geladeira|pacote||8|150|22|20
gouda|Gouda|queijo gouda|laticinios|geladeira|pacote||8|200|20|20
queijo_meia_cura|Queijo meia cura|queijo canastra,queijo da canastra|laticinios|geladeira|un|500|8|500|32|25
mascarpone|Mascarpone|queijo mascarpone|laticinios|geladeira|pote||20|200|24|
burrata|Burrata||laticinios|geladeira|un|150||150|24|
cheddar_cremoso|Cheddar cremoso|cheddar em pote,queijo cheddar cremoso|laticinios|geladeira|pote||20|200|10|
nata|Nata||laticinios|geladeira|pote||20|300|13|
coalhada|Coalhada||laticinios|geladeira|pote||15|400|11|
iogurte_grego|Iogurte grego||laticinios|geladeira|pote||18|100|4|
iogurte_sabor|Iogurte com sabor|iogurte de morango|laticinios|geladeira|pote||15|170|4|
leite_fermentado|Leite fermentado|yakult|laticinios|geladeira|pacote||15|480|11|
leite_sem_lactose|Leite sem lactose|leite zero lactose,leite integral sem lactose,leite desnatado sem lactose,leite semidesnatado sem lactose,leite integral zero lactose|laticinios|despensa|L||15|1000|7|
leite_amendoas|Leite de amêndoas|bebida de amendoas|laticinios|despensa|L||15|1000|16|
leite_aveia|Leite de aveia|bebida de aveia|laticinios|despensa|L||15|1000|15|
ghee|Manteiga ghee|ghee|laticinios|despensa|pote||14|200|30|
coracao_frango|Coração de frango|coracao de galinha|carnes|freezer|kg|||~1000|30|
moela|Moela|moela de frango|carnes|freezer|kg|||~1000|16|
figado|Fígado bovino|bife de figado,figado|carnes|freezer|kg|120||~1000|18|
peru|Peru|peru inteiro|carnes|freezer|un|4000||~1000|28|
fraldinha|Fraldinha||carnes|freezer|kg|||~1000|50|
cupim|Cupim||carnes|freezer|kg|||~1000|42|
costela_bovina|Costela bovina|costela de boi|carnes|freezer|kg|||~1000|32|
ossobuco|Ossobuco||carnes|freezer|kg|300||~1000|32|
lagarto|Lagarto||carnes|freezer|kg|||~1000|45|
coxao_duro|Coxão duro||carnes|freezer|kg|||~1000|42|
rabada|Rabada|rabo de boi|carnes|freezer|kg|||~1000|38|
pernil|Pernil suíno|pernil,pernil de porco|carnes|freezer|kg|||~1000|24|
panceta|Panceta fresca (barriga de porco)|panceta fresca,pancetta fresca,barriga de porco,barriga suina|carnes|freezer|kg|||~1000|32|
cordeiro|Carne de cordeiro|cordeiro,carneiro|carnes|freezer|kg|||~1000|75|
almondega_pronta|Almôndega pronta|almondega congelada|carnes|freezer|pacote|||500|18|
kafta|Kafta||carnes|freezer|pacote|||500|22|
nuggets|Nuggets|empanado de frango|carnes|freezer|pacote|||300|13|
paio|Paio||carnes|geladeira|un|250||250|14|5
salame|Salame|salame italiano|carnes|geladeira|pacote|||100|13|4
pepperoni|Pepperoni||carnes|geladeira|pacote|||100|16|3
mortadela|Mortadela||carnes|geladeira|g|||~1000|28|15
copa|Copa||carnes|geladeira|pacote|||100|22|4
pastrami|Pastrami||carnes|geladeira|pacote|||100|20|12
chorizo|Chorizo|chourico espanhol|carnes|geladeira|pacote|||200|24|5
morcela|Morcela|chourico de sangue|carnes|geladeira|kg|150||~1000|28|
pate|Patê||carnes|geladeira|pote||15|100|7|
atum_fresco|Atum fresco||carnes|freezer|g|180||~1000|100|
sardinha_fresca|Sardinha fresca||carnes|freezer|kg|80||~1000|20|
salmao_defumado|Salmão defumado||carnes|geladeira|pacote|||100|28|15
truta|Truta||carnes|freezer|g|200||~1000|70|
linguado|Linguado|file de linguado|carnes|freezer|g|150||~1000|75|
cacao_peixe|Cação|posta de cacao|carnes|freezer|g|200||~1000|45|
robalo|Robalo||carnes|freezer|g|200||~1000|85|
dourado|Dourado||carnes|freezer|g|200||~1000|50|
lula|Lula|aneis de lula|carnes|freezer|g|||~1000|60|
polvo|Polvo||carnes|freezer|g|||~1000|110|
mexilhao|Mexilhão|marisco|carnes|freezer|g|||~1000|45|
siri|Siri|carne de siri|carnes|freezer|g|||~1000|90|
kani|Kani|kani kama|carnes|freezer|pacote|||200|14|
aliche|Aliche|anchova em conserva|carnes|geladeira|pote||10|50|18|
molho_pesto|Molho pesto|pesto|despensa|geladeira|pote||15|180|20|
molho_pimenta|Molho de pimenta|tabasco|despensa|despensa|garrafa||15|60|10|
sriracha|Sriracha||despensa|geladeira|garrafa||15|250|22|
molho_tare|Molho tarê|tare,teriyaki,molho teriyaki|despensa|geladeira|garrafa||18|150|10|
molho_ostra|Molho de ostra||despensa|geladeira|garrafa||18|150|14|
molho_agridoce|Molho agridoce||despensa|geladeira|garrafa||18|200|11|
molho_branco|Molho branco pronto|bechamel,molho branco,molho bechamel|despensa|despensa|caixa||15|300|9|
molho_alho|Molho de alho||despensa|geladeira|garrafa||15|150|9|
molho_salada|Molho para salada||despensa|geladeira|garrafa||15|235|11|
misso|Missô|pasta de soja|despensa|geladeira|pote||18|500|22|
homus|Homus|hummus|despensa|geladeira|pote||15|200|14|
oleo_coco|Óleo de coco||despensa|despensa|pote||13|200|18|
vinagre_arroz|Vinagre de arroz||despensa|despensa|garrafa||15|300|14|
creme_cebola|Creme de cebola|sopa de cebola em po|despensa|despensa|pacote||9|60|5|
seleta_legumes|Seleta de legumes em lata|jardineira,seleta de legumes|despensa|despensa|lata||12|170|5|
pimentao_conserva|Pimentão em conserva|pimentao assado em pote|despensa|geladeira|pote||15|250|18|
alga_nori|Alga nori|nori|despensa|despensa|pacote|||25|18|
leite_coco_light|Leite de coco light||despensa|despensa|garrafa||15|200|6|
pao_integral|Pão integral|pao de forma integral|despensa|despensa|pacote|||450|11|25
pao_ciabatta|Pão ciabatta|ciabatta|despensa|despensa|un|100||100|4|
pao_italiano|Pão italiano||despensa|despensa|un|400||400|15|30
baguete|Baguete||despensa|despensa|un|250||250|9|15
croissant|Croissant||despensa|despensa|un|60||60|7|
torrada|Torrada|torrada integral|despensa|despensa|pacote|||140|6|
tortilha_milho|Tortilha de milho||despensa|despensa|pacote|||250|16|
bolacha_arroz|Bolacha de arroz|biscoito de arroz|despensa|despensa|pacote|||100|8|
crouton|Croûton||despensa|despensa|pacote||5|100|9|
salgadinho|Salgadinho|batata chips|despensa|despensa|pacote|||100|10|
panetone|Panetone||despensa|despensa|un|400||400|22|
massa_panqueca|Massa pronta de panqueca||despensa|geladeira|pacote|||300|12|
suco_laranja|Suco de laranja|suco de laranja pronto|outros|geladeira|L||15|1000|12|
suco_uva|Suco de uva integral|suco de uva|outros|despensa|garrafa||15|1000|17|
polpa_fruta|Polpa de fruta congelada|polpa de fruta|outros|freezer|pacote|||400|14|
cha|Chá em sachê|cha preto,cha verde,camomila,cha,cha de camomila,cha de hortela|outros|despensa|caixa|||20|7|
cha_mate|Chá-mate|mate|outros|despensa|caixa||4|200|9|
cappuccino|Cappuccino em pó|cappuccino|outros|despensa|pote||8|200|15|
cafe_soluvel|Café solúvel||outros|despensa|pote||3|100|19|
cafe_capsula|Café em cápsula||outros|despensa|caixa|||55|22|
cachaca|Cachaça|pinga|outros|despensa|garrafa||15|1000|22|
vodca|Vodca|vodka|outros|despensa|garrafa||15|1000|32|
rum|Rum||outros|despensa|garrafa||15|1000|40|
conhaque|Conhaque||outros|despensa|garrafa||15|1000|28|
saque|Saquê||outros|despensa|garrafa||15|740|35|
espumante|Espumante||outros|geladeira|garrafa||15|750|45|
licor|Licor||outros|despensa|garrafa||15|700|45|
agua_tonica|Água tônica||outros|geladeira|lata||15|350|5|
energetico|Energético||outros|geladeira|lata|||250|10|
acai|Açaí|polpa de acai|outros|freezer|pote||15|1000|28|
lasanha_congelada|Lasanha congelada||outros|freezer|caixa|||600|19|
pao_alho|Pão de alho||outros|freezer|pacote|||400|17|
salgados_congelados|Salgados congelados|coxinha,quibe,bolinha de queijo|outros|freezer|pacote|||500|20|
frutas_vermelhas|Frutas vermelhas congeladas|frutas vermelhas|outros|freezer|pacote|||400|20|
mandioca_congelada|Mandioca congelada||outros|freezer|pacote|||1000|12|
tofu|Tofu|tofu firme,tofu defumado|outros|geladeira|pacote|||250|14|30
sopa_pronta|Sopa pronta|sopa em po|outros|despensa|pacote||8|70|6|
abobora_moranga|Abóbora-moranga|moranga|hortifruti|geladeira|un|1500||~1000|5|
vinagre_vinho_branco|Vinagre de vinho branco||despensa|despensa|garrafa||15|750|7|
cogumelo|Cogumelo|champignon|hortifruti|geladeira|bandeja|||200|12|`;
export const CATEGORIAS = [['geladeira', 'Geladeira'], ['freezer', 'Freezer'], ['despensa', 'Despensa'], ['hortifruti', 'Hortifruti'], ['carnes', 'Carnes e proteínas'], ['laticinios', 'Laticínios'], ['outros', 'Outros']];
export const LOCAIS = [['geladeira', 'Geladeira'], ['freezer', 'Freezer'], ['despensa', 'Despensa'], ['fruteira', 'Fruteira']];
export const UNIDADES = ['un', 'g', 'kg', 'ml', 'L', 'pacote', 'caixa', 'lata', 'pote', 'garrafa', 'maço', 'bandeja', 'fatia'];
const num = (s) => (s === '' || s === undefined ? null : Number(s));
export const PRODUTOS = Object.fromEntries(TABELA.trim().split('\n').map((l) => {
  const [k, nome, outros, categoria, local, unidade, gUn, gColher, emb, preco, gFatia] = l.split('|');
  return [k, { k, nome, outros: outros ? outros.split(',') : [], categoria, local, unidade, gUn: num(gUn), gColher: num(gColher), porPeso: emb.startsWith('~'), emb: Number(emb.replace('~', '')), preco: Number(preco), gFatia: num(gFatia) }];
}));

// Nomes que não dizem qual é. No estoque, o app pergunta; enquanto ninguém responde, só valem como troca. [pergunta, respostas]
export const QUAL = {
  queijo: ['Qual queijo?', ['mucarela', 'queijo_prato', 'cheddar', 'parmesao', 'minas', 'minas_padrao', 'queijo_coalho', 'provolone', 'gorgonzola']], peixe: ['Qual peixe?', ['tilapia', 'merluza', 'pescada', 'salmao', 'bacalhau']],
  pimenta_qual: ['Qual pimenta?', ['pimenta', 'pimenta_calabresa', 'pimenta_dedo', 'pimenta_caiena', 'chipotle']], vinho: ['Qual vinho?', ['vinho_branco', 'vinho_tinto']], frango: ['Qual parte do frango?', ['frango_peito', 'sobrecoxa', 'asa', 'frango_desfiado', 'frango_inteiro']],
  linguica_qual: ['Qual linguiça?', ['linguica', 'calabresa', 'linguica_frango']], macarrao: ['Qual macarrão?', ['espaguete', 'penne']], pimentao: ['Qual pimentão?', ['pimentao_vermelho', 'pimentao_verde']], caldo: ['Caldo de quê?', ['caldo_legumes', 'caldo_galinha', 'caldo_carne']],
  abobora: ['Qual abóbora?', ['abobora_cabotia', 'abobora_pescoco', 'abobora_moranga']], cogumelo: ['Qual cogumelo?', ['cogumelo_paris', 'champignon_conserva', 'shitake', 'shimeji']],
  pancetta_qual: ['Qual pancetta: curada ou fresca?', ['pancetta', 'panceta']], erva_doce_qual: ['Qual erva-doce?', ['erva_doce', 'erva_doce_semente', 'cha_erva_doce']],
};
// A receita pede só "queijo" ou "vinho": qualquer um destes É o que ela pede. Alimentos diferentes entre si nunca entram aqui.
export const ACEITA = {
  queijo: ['mucarela', 'queijo_prato', 'cheddar', 'minas', 'minas_padrao', 'parmesao', 'provolone', 'queijo_coalho', 'gouda', 'emmental', 'gruyere', 'queijo_meia_cura'], peixe: ['merluza', 'tilapia', 'pescada', 'linguado', 'robalo', 'dourado'], ...Object.fromEntries(['pimenta_qual', 'vinho', 'frango', 'linguica_qual', 'macarrao', 'pimentao', 'caldo', 'abobora', 'cogumelo'].map((k) => [k, QUAL[k][1]])),
};
// Quem não come "queijo", "peixe" ou "frango" não come nenhum destes.
export const GRUPO = {
  queijo: 'cream_cheese requeijao bufala ricota cottage brie camembert gruyere emmental gouda queijo_meia_cura mascarpone burrata cheddar_cremoso pecorino gorgonzola'.split(' '), peixe: 'pescada atum atum_fresco sardinha sardinha_fresca salmao salmao_defumado truta linguado cacao_peixe robalo dourado bacalhau aliche'.split(' '), frango: 'coracao_frango moela nuggets linguica_frango'.split(' '),
};
// Troca possível: outro alimento que quebra o galho. Aparece com o nome dos dois e nunca conta como "tem".
export const TROCA = {
  limao: ['limao_siciliano'], limao_siciliano: ['limao'], limao_cravo: ['limao'], cebola: ['cebola_roxa'], cebola_roxa: ['cebola'], alho: ['alho_po'], alho_poro: ['cebola'], tomate: ['tomate_cereja'], tomate_cereja: ['tomate'], pimentao_vermelho: ['pimentao_verde'], pimentao_verde: ['pimentao_vermelho'],
  alface: ['mix_folhas'], mix_folhas: ['alface'], rucula: ['agriao'], repolho_roxo: ['repolho'], ervilha_torta: ['vagem'], milho: ['milho_espiga'], abacate: ['avocado'], salsinha: ['cheiro_verde'], cheiro_verde: ['salsinha', 'cebolinha'],
  pimenta_dedo: ['pimenta_calabresa'], pimenta_calabresa: ['pimenta_caiena'], chipotle: ['paprica_defumada'], gengibre_po: ['gengibre'], arroz_integral: ['arroz'], feijao_vermelho: ['feijao'], espaguete: ['penne'], penne: ['espaguete'], farinha_rosca: ['panko'], panko: ['farinha_rosca'],
  acucar_mascavo: ['acucar_demerara'], creme_azedo: ['iogurte'], cream_cheese: ['requeijao'], requeijao: ['cream_cheese'], mucarela: ['queijo_prato'], queijo_prato: ['mucarela'], parmesao: ['pecorino'], file_mignon: ['alcatra'], file_mignon_suino: ['lombo'], mostarda_dijon: ['mostarda'],
  frango_desfiado: ['frango_peito'], alcatra: ['coxao_mole', 'contrafile', 'patinho', 'maminha'], coxao_mole: ['patinho', 'alcatra', 'contrafile'], patinho: ['coxao_mole', 'alcatra'], contrafile: ['alcatra', 'ancho'], maminha: ['alcatra'], acem: ['musculo', 'paleta'], tilapia: ['merluza', 'pescada'], merluza: ['pescada', 'tilapia'], pescada: ['merluza', 'tilapia'],
  presunto: ['apresuntado'], margarina: ['manteiga'], sal_grosso: ['sal_parrilla', 'sal'], vinagre_vinho: ['vinagre', 'vinagre_maca'], caldo_legumes: ['caldo_galinha'], caldo_galinha: ['caldo_legumes'], caldo_carne: ['caldo_galinha', 'caldo_legumes'],
  maca_verde: ['maca'], pao_forma: ['pao_integral'], suco_laranja: ['laranja'], pancetta: ['bacon'], laranja_bahia: ['laranja'], nectarina: ['pessego'], framboesa: ['amora', 'morango'], amora: ['framboesa'], escarola: ['almeirao'], almeirao: ['escarola'], acelga: ['repolho'], inhame: ['cara'], cara: ['inhame'], abobora_cabotia: ['abobora_moranga', 'abobora_pescoco'], abobora_moranga: ['abobora_cabotia', 'abobora_pescoco'], abobora_pescoco: ['abobora_moranga', 'abobora_cabotia'],
  cogumelo_paris: ['champignon_conserva', 'shitake'], champignon_conserva: ['cogumelo_paris'], shitake: ['shimeji', 'cogumelo_paris'], shimeji: ['shitake', 'cogumelo_paris'], pimenta_jalapeno: ['pimenta_dedo'], pimenta_branca: ['pimenta'], sal_rosa: ['sal'], salsa_desidratada: ['salsinha'], manjerona: ['oregano'], sriracha: ['molho_pimenta'],
  farinha_integral: ['farinha_trigo'], polvilho_azedo: ['polvilho_doce'], polvilho_doce: ['polvilho_azedo'], fecula_batata: ['amido'], aletria: ['espaguete'], gotas_chocolate: ['chocolate'], coco_flocos: ['coco_ralado'], xarope_glicose: ['mel'], melado: ['mel'],
  brie: ['camembert'], camembert: ['brie'], gruyere: ['emmental'], emmental: ['gruyere', 'queijo_prato'], gouda: ['queijo_prato'], queijo_meia_cura: ['minas_padrao'], ricota: ['cottage'], cottage: ['ricota'], mascarpone: ['cream_cheese'], burrata: ['bufala'], nata: ['creme_fresco'], iogurte_grego: ['iogurte'], ghee: ['manteiga'], pecorino: ['parmesao'],
  fraldinha: ['maminha'], lagarto: ['coxao_duro'], coxao_duro: ['lagarto'], pernil: ['lombo'], paio: ['calabresa'], linguado: ['tilapia', 'pescada'], robalo: ['pescada', 'linguado'], dourado: ['robalo', 'pescada'], cacao_peixe: ['pescada'], truta: ['salmao'],
  vinagre_vinho_branco: ['vinagre_vinho', 'vinagre'], vinagre_arroz: ['vinagre_maca'], leite_coco_light: ['leite_coco'], pao_integral: ['pao_forma'], pao_italiano: ['pao_frances'], baguete: ['pao_frances'], pao_ciabatta: ['pao_frances'], tortilha_milho: ['rap10'], mandioca_congelada: ['mandioca'],
};
// Temperos secos: usados aos poucos, então o app não adivinha quanto baixar do estoque.
export const SECOS = 'erva_doce_semente manjerona ervas_finas lemon_pepper curry acafrao_terra pimenta_siria pimenta_branca cravo canela_pau anis_estrelado cardamomo coentro_grao salsa_desidratada tempero_pronto sal_rosa fumaca_liquida mostarda_grao zaatar'.split(' ');
// Chaves que se dividiram: o preço que a casa já corrigiu na antiga vale até corrigirem na nova.
const HERDA = { pimentao_vermelho: 'pimentao', pimentao_verde: 'pimentao', espaguete: 'talharim', maca_verde: 'maca', abobora_cabotia: 'abobora', abobora_moranga: 'abobora', vinagre_vinho_branco: 'vinagre_vinho', suco_laranja: 'suco', suco_uva: 'suco', cha_erva_doce: 'cha' };
export const precosDaCasa = (p = {}) => ({ ...Object.fromEntries(Object.entries(HERDA).filter(([, de]) => p?.[de]).map(([k, de]) => [k, p[de]])), ...p });
