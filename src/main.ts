import './styles/tokens.css';
import './styles/base.css';
import './styles/hub.css';
import './styles/shared-ui.css';
import './styles/heroes.css';
import './styles/campaign.css';
import './styles/battle.css';
import './styles/hero-progression.css';
import './styles/enhancements.css';
import './styles/preparation.css';
import './styles/summon.css';
import './styles/summon-ref.css';
import './styles/wow-menus.css';

import { AppRouter } from './core/router';
import { playerStore } from './core/store';
import { applyGraphicsPrefsToDom } from './core/graphicsPrefs';
import { HubScreen } from './hub/HubScreen';
import { HeroesScreen } from './screens/heroes/HeroesScreen';
import { CampaignScreen } from './screens/campaign/CampaignScreen';
import { PreparationScreen } from './screens/preparation/PreparationScreen';
import { SummonScreen } from './screens/summon/SummonScreen';
import { BattleScreen } from './screens/battle/BattleScreen';

// Sync persisted graphics quality & Pixel Crisp mode on boot (#044, #045)
applyGraphicsPrefsToDom(
  playerStore.snapshot.graphicsQuality,
  playerStore.snapshot.pixelCrisp,
);
playerStore.subscribe((save) => {
  applyGraphicsPrefsToDom(save.graphicsQuality, save.pixelCrisp);
});

const root = document.getElementById('hub-root');

if (root) {
  const router = new AppRouter(root, (route, navigate) => {
    switch (route.name) {
      case 'hub':
        return new HubScreen((action) => {
          if (action === 'campaign') navigate({ name: 'campaign' });
          else if (action === 'heroes') navigate({ name: 'heroes' });
          else if (action === 'summon') navigate({ name: 'summon' });
        });
      case 'heroes':
        return new HeroesScreen(navigate, route.heroId, route.tab, route.slot);
      case 'campaign':
        return new CampaignScreen(navigate, route.chapterId);
      case 'preparation':
        return new PreparationScreen(navigate, route.chapterId, route.stageId);
      case 'summon':
        return new SummonScreen(navigate);
      case 'battle':
        return new BattleScreen(route.chapterId, route.stageId, navigate, Boolean(route.autoFarm));
    }
  });

  router.start({ name: 'hub' });
}
