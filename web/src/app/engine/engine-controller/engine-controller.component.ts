import { type AfterContentInit, Component, type ElementRef, type OnInit, ViewChild, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConnectorServiceToken } from '../../connector/connector.interface';
import { DataService } from '../../services/data-service/data.service';
import { StateService } from '../../services/state-service/state.service';
import { ICON_DIRECTIVES } from '../../ui/icons';
import { type Engine, PersistentEngine as PersistentEngine, SimpleEngine } from '../types';
import { SettingsService } from '../../services/settings-service/settings.service';
import { SpeedSliderComponent } from './speed-slider/speed-slider.component';

@Component({
    selector: 'app-engine-controller',
    imports: [FormsModule, ...ICON_DIRECTIVES, SpeedSliderComponent],
    templateUrl: './engine-controller.component.html',
    styleUrl: './engine-controller.component.css',
})
export class EngineControllerComponent implements OnInit, AfterContentInit {
    private connector = inject(ConnectorServiceToken);
    private data = inject(DataService);
    private static stateService: StateService | null = null;
    private stateService = inject(StateService);
    protected settingService = inject(SettingsService)

    public engine = input.required<Engine>();
    public isSimpleEngine = computed(() => this.engine() instanceof SimpleEngine);
    public persistentEngine = computed(() => this.engine() as PersistentEngine); // bit of a hack to get around type narrowing not really working in the template
    protected static wideFunctions = signal(false);

    protected wideFunctions = EngineControllerComponent.wideFunctions;
    protected onResize = EngineControllerComponent.onResize;

    ngOnInit(): void {
        EngineControllerComponent.stateService = this.stateService;
        EngineControllerComponent.onResize();
    }

    ngAfterContentInit(): void {
        this.resetStateIfRequired();
    }

    async toggleFunction(number: number) {
        const address = this.engine().address

        if (!address) {
            return;
        }

        this.engine().functions[number].isActive = !this.engine().functions[number].isActive;
        console.log('toggleFunction', number, this.engine().functions[number].isActive);
        await this.connector.setFunction(address, number, this.engine().functions[number].isActive);

        if (!this.isSimpleEngine()) {
            await this.data.addOrUpdateEngine(this.persistentEngine());
        }
    }

    async setDirection(forward: boolean) {
        console.log('setDirection', this.engine().speed, forward);
        
        this.engine().speed = 0;
        this.engine().isForwards = forward;
        
        const address = this.engine().address

        if (!address) {
            return;
        }

        await this.connector.setSpeed128(address, this.engine().speed, forward);
        if (!this.isSimpleEngine()) {
            await this.data.addOrUpdateEngine(this.persistentEngine());
        }
    }

    async setSpeed() {
        console.log('setSpeed', this.engine().speed, this.engine().isForwards);

        const address = this.engine().address

        if (!address) {
            return;
        }

        await this.connector.setSpeed128(address, this.engine().speed, this.engine().isForwards);

        if (!this.isSimpleEngine()) {
            await this.data.addOrUpdateEngine(this.persistentEngine());
        }
    }

    editEngine() {
        this.stateService.editingEngine.set(this.persistentEngine());
    }

    deactivateEngine() {
        this.stateService.deactivateEngine(this.engine());
        EngineControllerComponent.onResize();
    }

    protected static onResize() {
        const clientWidth = window.innerWidth;
        const engines = EngineControllerComponent.stateService?.activeEngines().length ?? 0;
        let availableWidthPerElement = clientWidth / engines;
        availableWidthPerElement > 600
            ? EngineControllerComponent.wideFunctions.set(true)
            : EngineControllerComponent.wideFunctions.set(false);

        if (availableWidthPerElement > 800) {
            availableWidthPerElement = 800;
        }

        if (availableWidthPerElement < 400) {
            // Don't force the controller wider than the viewport,
            // so a single engine fits on small mobile screens
            availableWidthPerElement = Math.min(400, clientWidth);
        }

        document.documentElement.style.setProperty('--engine-controller-width', `${availableWidthPerElement}px`);
    }

    protected resetStateIfRequired() {
        const engine = this.engine();

        if (engine instanceof PersistentEngine && ( this.connector.sessionUuid() !== engine.lastActiveSession || engine.lastActiveSession === null)) {
            engine.speed = 0;
            engine.isForwards = true;
            engine.lastActiveSession = this.connector.sessionUuid();
            for (const f of engine.functions) {
                f.isActive = false;
            }
            this.data.addOrUpdateEngine(engine);
        }
    }
}
