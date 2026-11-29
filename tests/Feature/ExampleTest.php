<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }

    public function test_login_page_renders_with_cosmic_design_and_role_selection(): void
    {
        $response = $this->get('/login');

        $response->assertStatus(200);
        $response->assertSee('auth-glass-shell');
        $response->assertSee('cosmic-starfield');
        $response->assertSee('role-card-shipper');
        $response->assertSee('role-card-buyer');
        $response->assertSee('Pengirim (Shipper)');
        $response->assertSee('Pembeli (Buyer)');
        $response->assertSee('password-input-wrap');
        $response->assertSee('btn-password-toggle');
        $response->assertSee('btn-link-forgot-password');
        $response->assertSee('form-forgot-password');
        $response->assertSee('form-reset-password');
        $response->assertSee('reg-password-confirmation');
        $response->assertSee('meridian.css?v=' . filemtime(public_path('assets/css/meridian.css')));

        $this->get('/forgot-password')->assertStatus(200)->assertSee('form-forgot-password');
        $this->get('/reset-password')->assertStatus(200)->assertSee('form-reset-password');
        foreach (['/admin', '/operator', '/shipper', '/buyer', '/track'] as $dashboardRoute) {
            $this->get($dashboardRoute)
                ->assertStatus(200)
                ->assertSee('ws-inline-globe-stage')
                ->assertSee('ws-globe-split')
                ->assertSee('ws-inline-globe-map')
                ->assertSee('ws-globe-side-panel')
                ->assertDontSee('ws-inline-globe-hud');
        }
    }
}
