import { Component, signal } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { Home} from './features/home/components/home';
import { City } from './features/city/components/city';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, Home, City],
  template: `<div id="content">
              <router-outlet /> 
              <br>
              <div id="footer">
                <a href="https://jordancw.pythonanywhere.com">
                  <h2>Back to Portfolio</h2>
                </a>
              </div>
            </div>
            `,
  styleUrl: './app.css'
})

export class App {
  protected readonly title = signal('WeatherTracker');
}
