Pod::Spec.new do |s|
  s.name           = 'WatchBridge'
  s.version        = '1.0.0'
  s.summary        = 'Geardown iPhone to Apple Watch link'
  s.description    = 'WatchConnectivity bridge for the Geardown Apple Watch app.'
  s.license        = 'UNLICENSED'
  s.author         = 'Geardown'
  s.homepage       = 'https://geardown.app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'WatchConnectivity'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
