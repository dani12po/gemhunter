'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Card, PageHeader, Button } from '@/components/ui';
import { TradingNetworkBanners, useNetworkGuard } from '@/components/shared/TradingNetworkGuard';
import { TRADE_CONTENT as C } from '@/content/trade';
import { useCreateTokenWizard } from '@/features/create-token/useCreateTokenWizard';
import { WizardStepper } from '@/features/create-token/WizardStepper';
import { CreateTokenStep1 } from '@/features/create-token/CreateTokenStep1';
import { CreateTokenStep2 } from '@/features/create-token/CreateTokenStep2';
import { CreateTokenStep3 } from '@/features/create-token/CreateTokenStep3';
import { TokenPreview } from '@/features/create-token/TokenPreview';

export default function CreateTokenPage() {
  const wizard = useCreateTokenWizard();
  const { txDisabled } = useNetworkGuard();

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={C.createTokenTitle} subtitle={C.createTokenSubtitle} />
      <TradingNetworkBanners />
      <WizardStepper current={wizard.step} />

      {wizard.success ? (
        <CreateTokenStep3
          formData={wizard.formData}
          options={wizard.options}
          fees={wizard.fees}
          logoPreview={wizard.logoPreview}
          isLoading={false}
          statusMsg=""
          success={wizard.success}
          connected={wizard.connected}
          txDisabled={txDisabled}
          onSubmit={wizard.submit}
          onReset={wizard.reset}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="p-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={wizard.step}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {wizard.step === 1 && (
                  <CreateTokenStep1
                    formData={wizard.formData}
                    setField={wizard.setField}
                    errors={wizard.stepErrors}
                    logoFile={wizard.logoFile}
                    logoPreview={wizard.logoPreview}
                    onLogoChange={wizard.setLogo}
                  />
                )}
                {wizard.step === 2 && (
                  <CreateTokenStep2
                    options={wizard.options}
                    setOptions={wizard.setOptions}
                    fees={wizard.fees}
                  />
                )}
                {wizard.step === 3 && (
                  <CreateTokenStep3
                    formData={wizard.formData}
                    options={wizard.options}
                    fees={wizard.fees}
                    logoPreview={wizard.logoPreview}
                    isLoading={wizard.isLoading}
                    statusMsg={wizard.statusMsg}
                    success={null}
                    connected={wizard.connected}
                    txDisabled={txDisabled}
                    onSubmit={wizard.submit}
                    onReset={wizard.reset}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex justify-between gap-2 border-t border-gh-border pt-4">
              <Button
                variant="secondary"
                onClick={wizard.goBack}
                disabled={wizard.step === 1}
                aria-label={C.backButton}
              >
                {C.backButton}
              </Button>
              {wizard.step < 3 && (
                <Button
                  variant="primary"
                  onClick={wizard.goNext}
                  disabled={wizard.step === 1 && Object.keys(wizard.stepErrors).length > 0}
                  aria-label={C.createTokenNextStep}
                >
                  {C.createTokenNextStep}
                </Button>
              )}
            </div>
          </Card>

          <div className="flex flex-col gap-4">
            <TokenPreview formData={wizard.formData} logoPreview={wizard.logoPreview} />
          </div>
        </div>
      )}
    </div>
  );
}
