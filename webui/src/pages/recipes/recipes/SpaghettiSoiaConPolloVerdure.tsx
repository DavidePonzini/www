import { defineRecipe } from './Util';

import {
    CookingTime,
    PreparationTime,
    RecipeLayout,
} from '../../../components/recipes';
import { Step, Parallel, ParallelBranch } from '../../../components/flow';

const TITLE = 'Spaghetti di soia con pollo e verdure';

function SpaghettiSoiaConPolloVerdure() {
    return (
        <RecipeLayout
            title={TITLE}
            servings={3}
            source='Internet'
            addedOn='28/11/2026'
            times={<>
                <PreparationTime time='30 min' />
                <CookingTime time='20 min' flame='medio-alta' />
                <CookingTime time='1 min' flame='alta' />
            </>}
            ingredients={[
                { name: 'Spaghetti di soia', quantity: 300, unit: 'g' },
                { name: 'Germogli di soia', quantity: 50, unit: 'g' },
                { name: 'Peperoni rossi', quantity: 230, unit: 'g' },
                { name: 'Carote', quantity: 130, unit: 'g' },
                { name: 'Cipollotto fresco', quantity: 60, unit: 'g' },
                { name: 'Zenzero fresco', quantity: 50, unit: 'g' },
                { name: 'Salsa di soia', quantity: 50, unit: 'g' },
                { name: 'Peperoncino verde piccante', quantity: 40, unit: 'g' },
                { name: 'Olio di semi', quantity: 20, unit: 'g' },
                { name: 'Aglio', quantity: 2, unit: 'spicchi' },
                { name: 'Succo di lime', quantity: 1, unit: 'bicchierino' },
                { name: 'Petto di pollo', quantity: 400, unit: 'g', category: 'Pollo marinato' },
                { name: 'Olio di semi di girasole', quantity: 13, unit: 'g', category: 'Pollo marinato' },
                { name: 'Salsa di soia', quantity: 33, unit: 'g', category: 'Pollo marinato' },
                { name: 'Lime', quantity: 1, category: 'Pollo marinato' },
            ]}
            instructions={<>
                <Parallel>
                    <ParallelBranch>
                        <Parallel>
                            <ParallelBranch>
                                <Step>Tagliare peperoni, carote, peperoncino, aglio e zenzero a bastoncini</Step>
                            </ParallelBranch>

                            <ParallelBranch>
                                <Step>Tagliare cipollotto a rondelle</Step>
                            </ParallelBranch>

                            <ParallelBranch>
                                <Step>Tagliare il pollo a bocconcini</Step>
                                <Step>Aggiungere olio di semi, soia, succo di lime</Step>
                                <Step>Mescolare</Step>
                                <Step>Cuocere nel wok a fiamma medio-alta fino a che la carne diventi dorata</Step>
                                <Step>Trasferire in una ciotola</Step>
                                <Step>Pulire il wok <i>(far bollire un po' d'acqua)</i></Step>
                            </ParallelBranch>
                        </Parallel>

                        <Step>Mettere olio in wok, scaldare a temperatura medio-alta</Step>
                        <Step>Saltere le verdure per 7 minuti</Step>
                        <Step>Aggiungere salsa di soia</Step>
                        <Step>Aggiungere pollo e germogli di soia</Step>
                    </ParallelBranch>

                    <ParallelBranch>
                        <Step>Far bollire l'acqua in una pentola</Step>
                        <Step>Spegnere il fuoco e versare gli spaghetti di soia</Step>
                        <Step>Lasciare reidratare per 3 minuti</Step>
                    </ParallelBranch>

                </Parallel>
                <Step>Scolare gli spaghetti nel wok</Step>
                <Step>Regolare di salsa di soia</Step>
                <Step>Cuocere un ultimo minuto a fiamma alta</Step>

            </>}
        />
    );
}

export default defineRecipe(SpaghettiSoiaConPolloVerdure, TITLE);
